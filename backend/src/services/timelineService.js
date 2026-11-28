const { query } = require('../config/database');

const DEFAULT_TRACKS = [
  { track_index: 1, track_type: 'original_video', name: '1. វីដេអូដើម (Original Video)', volume: 1.0, color: '#3b82f6' },
  { track_index: 2, track_type: 'khmer_dubbed_audio', name: '2. សំឡេងខ្មែរ AI (Khmer Dubbed)', volume: 1.0, color: '#10b981' },
  { track_index: 3, track_type: 'original_audio', name: '3. សំឡេងដើម (Original Audio)', volume: 0.15, color: '#64748b' },
  { track_index: 4, track_type: 'background_music', name: '4. ភ្លេងផ្ទៃខាងក្រោយ (BGM)', volume: 0.35, color: '#8b5cf6' },
  { track_index: 5, track_type: 'sound_effects', name: '5. បែបផែនសំឡេង (SFX)', volume: 0.7, color: '#f59e0b' },
  { track_index: 6, track_type: 'khmer_subtitles', name: '6. អក្សររត់ខ្មែរ (Subtitles)', volume: 1.0, color: '#06b6d4' },
  { track_index: 7, track_type: 'logo_watermark', name: '7. ឡូហ្គោ / Watermark', volume: 1.0, color: '#ec4899' },
  { track_index: 8, track_type: 'advertisement_video', name: '8. វីដេអូពាណិជ្ជកម្ម (Ads)', volume: 1.0, color: '#ef4444' },
  { track_index: 9, track_type: 'promo_overlays', name: '9. អក្សរ និង Promo Overlays', volume: 1.0, color: '#14b8a6' },
];

class TimelineService {
  /**
   * Ensure all 9 default timeline_tracks exist for a movie, and seed initial clips if empty.
   */
  async ensureDefaultTracks(movieId) {
    let tracks = await query(
      'SELECT * FROM timeline_tracks WHERE movie_id = ? ORDER BY track_index ASC',
      [movieId]
    );

    if (tracks.length === 0) {
      for (const t of DEFAULT_TRACKS) {
        await query(
          `INSERT INTO timeline_tracks (movie_id, track_index, track_type, name, is_muted, is_locked, volume)
           VALUES (?, ?, ?, ?, FALSE, FALSE, ?)`,
          [movieId, t.track_index, t.track_type, t.name, t.volume]
        );
      }
      tracks = await query(
        'SELECT * FROM timeline_tracks WHERE movie_id = ? ORDER BY track_index ASC',
        [movieId]
      );
      await this.seedInitialClips(movieId, tracks);
    }

    return tracks;
  }

  async seedInitialClips(movieId, tracks) {
    const existingClips = await query('SELECT COUNT(*) AS cnt FROM timeline_clips WHERE movie_id = ?', [movieId]);
    if ((existingClips[0]?.cnt || 0) > 0) return;

    const trackByType = new Map(tracks.map((t) => [t.track_type, t]));
    const movieRows = await query('SELECT * FROM movies WHERE id = ? LIMIT 1', [movieId]);
    const movie = movieRows[0];
    const movieDuration = Math.max(10, Number(movie?.duration || 60));

    if (movie && trackByType.has('original_video')) {
      const vt = trackByType.get('original_video');
      await query(
        `INSERT INTO timeline_clips (track_id, movie_id, clip_type, title, source_path, start_time, end_time, volume, color)
         VALUES (?, ?, 'video', ?, ?, 0, ?, 1.0, '#3b82f6')`,
        [vt.id, movieId, movie.original_filename, `/uploads/movies/${movie.stored_filename}`, movieDuration]
      );
    }

    if (movie && trackByType.has('original_audio')) {
      const oat = trackByType.get('original_audio');
      await query(
        `INSERT INTO timeline_clips (track_id, movie_id, clip_type, title, source_path, start_time, end_time, volume, color)
         VALUES (?, ?, 'original_audio', 'Original Track', ?, 0, ?, 0.15, '#64748b')`,
        [oat.id, movieId, `/uploads/movies/${movie.stored_filename}`, movieDuration]
      );
    }

    const dialogues = await query(
      `SELECT d.*, t.audio_filename
       FROM dialogues d
       LEFT JOIN tts_audio t ON t.id = (
         SELECT t2.id FROM tts_audio t2 WHERE t2.dialogue_id = d.id ORDER BY t2.created_at DESC LIMIT 1
       )
       WHERE d.movie_id = ?
       ORDER BY d.start_time ASC`,
      [movieId]
    );

    const dubTrack = trackByType.get('khmer_dubbed_audio');
    const subTrack = trackByType.get('khmer_subtitles');

    for (const d of dialogues) {
      if (d.audio_filename && dubTrack) {
        await query(
          `INSERT INTO timeline_clips (track_id, movie_id, clip_type, title, asset_id, source_path, start_time, end_time, volume, color)
           VALUES (?, ?, 'khmer_tts', ?, ?, ?, ?, ?, 1.0, '#10b981')`,
          [
            dubTrack.id,
            movieId,
            (d.khmer_text || d.original_text || 'Khmer Line').slice(0, 40),
            d.id,
            `/uploads/tts/${d.audio_filename}`,
            d.start_time,
            Math.max(d.end_time, d.start_time + 0.5),
          ]
        );
      }
      if ((d.khmer_text || d.original_text) && subTrack) {
        await query(
          `INSERT INTO timeline_clips (track_id, movie_id, clip_type, title, asset_id, start_time, end_time, volume, color)
           VALUES (?, ?, 'subtitle', ?, ?, ?, ?, 1.0, '#06b6d4')`,
          [
            subTrack.id,
            movieId,
            (d.khmer_text || d.original_text).slice(0, 50),
            d.id,
            d.start_time,
            Math.max(d.end_time, d.start_time + 0.5),
          ]
        );
      }
    }
  }

  async getTimelineState(movieId) {
    const tracks = await this.ensureDefaultTracks(movieId);
    const clips = await query(
      'SELECT * FROM timeline_clips WHERE movie_id = ? ORDER BY start_time ASC, id ASC',
      [movieId]
    );
    const movieRows = await query('SELECT id, project_id, original_filename, stored_filename, duration, resolution FROM movies WHERE id = ? LIMIT 1', [movieId]);
    return {
      movie: movieRows[0] || null,
      tracks,
      clips,
    };
  }

  async addClip(movieId, payload) {
    const tracks = await this.ensureDefaultTracks(movieId);
    let trackId = payload.track_id;
    if (!trackId && payload.track_type) {
      const found = tracks.find((t) => t.track_type === payload.track_type);
      if (found) trackId = found.id;
    }
    if (!trackId) trackId = tracks[0].id;

    const res = await query(
      `INSERT INTO timeline_clips (track_id, movie_id, clip_type, title, asset_id, source_path, start_time, end_time, trim_start, trim_end, volume, fade_in, fade_out, color, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        trackId,
        movieId,
        payload.clip_type || 'custom',
        payload.title || 'New Clip',
        payload.asset_id || null,
        payload.source_path || null,
        Number(payload.start_time || 0),
        Number(payload.end_time || 5),
        Number(payload.trim_start || 0),
        Number(payload.trim_end || 0),
        payload.volume !== undefined ? Number(payload.volume) : 1.0,
        Number(payload.fade_in || 0),
        Number(payload.fade_out || 0),
        payload.color || '#3b82f6',
        payload.metadata ? JSON.stringify(payload.metadata) : null,
      ]
    );
    const rows = await query('SELECT * FROM timeline_clips WHERE id = ? LIMIT 1', [res.insertId]);
    return rows[0];
  }

  async updateClip(clipId, fields) {
    const allowed = ['track_id', 'title', 'start_time', 'end_time', 'trim_start', 'trim_end', 'volume', 'fade_in', 'fade_out', 'color'];
    const updates = [];
    const params = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        updates.push(`${key} = ?`);
        params.push(fields[key]);
      }
    }
    if (fields.metadata !== undefined) {
      updates.push('metadata = ?');
      params.push(JSON.stringify(fields.metadata));
    }
    if (updates.length > 0) {
      params.push(clipId);
      await query(`UPDATE timeline_clips SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    const rows = await query('SELECT * FROM timeline_clips WHERE id = ? LIMIT 1', [clipId]);
    return rows[0] || null;
  }

  async deleteClip(clipId) {
    const res = await query('DELETE FROM timeline_clips WHERE id = ?', [clipId]);
    return res.affectedRows > 0;
  }

  async updateTrack(trackId, fields) {
    const updates = [];
    const params = [];
    if (fields.is_muted !== undefined) { updates.push('is_muted = ?'); params.push(Boolean(fields.is_muted)); }
    if (fields.is_locked !== undefined) { updates.push('is_locked = ?'); params.push(Boolean(fields.is_locked)); }
    if (fields.volume !== undefined) { updates.push('volume = ?'); params.push(Number(fields.volume)); }
    if (fields.name !== undefined) { updates.push('name = ?'); params.push(fields.name); }
    if (updates.length > 0) {
      params.push(trackId);
      await query(`UPDATE timeline_tracks SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    const rows = await query('SELECT * FROM timeline_tracks WHERE id = ? LIMIT 1', [trackId]);
    return rows[0] || null;
  }

  async restoreTimelineState(movieId, snapshot) {
    if (!snapshot || !Array.isArray(snapshot.clips)) {
      throw new Error('Invalid timeline snapshot');
    }
    await this.ensureDefaultTracks(movieId);
    await query('DELETE FROM timeline_clips WHERE movie_id = ?', [movieId]);

    for (const c of snapshot.clips) {
      await query(
        `INSERT INTO timeline_clips (track_id, movie_id, clip_type, title, asset_id, source_path, start_time, end_time, trim_start, trim_end, volume, fade_in, fade_out, color, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.track_id,
          movieId,
          c.clip_type || 'custom',
          c.title || 'Clip',
          c.asset_id || null,
          c.source_path || null,
          Number(c.start_time || 0),
          Number(c.end_time || 5),
          Number(c.trim_start || 0),
          Number(c.trim_end || 0),
          c.volume !== undefined ? Number(c.volume) : 1.0,
          Number(c.fade_in || 0),
          Number(c.fade_out || 0),
          c.color || '#3b82f6',
          c.metadata ? (typeof c.metadata === 'string' ? c.metadata : JSON.stringify(c.metadata)) : null,
        ]
      );
    }

    return this.getTimelineState(movieId);
  }
}

module.exports = new TimelineService();
