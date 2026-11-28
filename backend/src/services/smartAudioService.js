const { query } = require('../config/database');
const timelineService = require('./timelineService');
const { ensureBuiltInAudioAssets } = require('../utils/audioAssetBootstrap');

class SmartAudioService {
  /**
   * Analyze movie dialogues/pauses and insert non-overlapping SFX clips onto Track 5 (sound_effects).
   */
  async analyzeAndRecommendSFX(movieId, userId) {
    ensureBuiltInAudioAssets();
    const tracks = await timelineService.ensureDefaultTracks(movieId);
    const sfxTrack = tracks.find((t) => t.track_type === 'sound_effects');
    if (!sfxTrack) throw new Error('Sound effects track not found');

    const dialogues = await query(
      'SELECT id, start_time, end_time, original_text, khmer_text FROM dialogues WHERE movie_id = ? ORDER BY start_time ASC',
      [movieId]
    );
    const sfxAssets = await query('SELECT * FROM sound_effect_assets ORDER BY id ASC');
    if (sfxAssets.length === 0) throw new Error('No sound effect assets available');

    const byCat = new Map();
    for (const a of sfxAssets) {
      if (!byCat.has(a.category)) byCat.set(a.category, a);
    }

    const recommendations = [];
    let lastInsertedEnd = -1;

    // Keyword & gap-based SFX placement
    for (let i = 0; i < dialogues.length; i++) {
      const d = dialogues[i];
      const text = `${d.original_text || ''} ${d.khmer_text || ''}`.toLowerCase();
      let chosen = null;

      if (/fight|punch|hit|kick|វាយ|ដាល់/.test(text)) chosen = byCat.get('Action & fighting');
      else if (/boom|explod|blast|crash|ផ្ទុះ/.test(text)) chosen = byCat.get('Explosion & impact');
      else if (/walk|run|step|door|ដើរ|រត់/.test(text)) chosen = byCat.get('Footsteps & movement');
      else if (/rain|storm|wind|thunder|ភ្លៀង|ខ្យល់/.test(text)) chosen = byCat.get('Nature & weather');
      else if (/car|street|city|traffic|ឡាន|ផ្លូវ/.test(text)) chosen = byCat.get('City & environment');
      else if (/scary|ghost|dark|fear|ខ្លាច|ខ្មោច/.test(text)) chosen = byCat.get('Horror & suspense');
      else if (/laugh|funny|haha|joke|សើច|កំប្លែង/.test(text)) chosen = byCat.get('Comedy');
      else if (/love|cry|heart|sorry|ស្រឡាញ់|យំ/.test(text)) chosen = byCat.get('Emotional & cinematic');
      else if (i > 0 && d.start_time - dialogues[i - 1].end_time > 3.0) {
        chosen = byCat.get('Transitions & cinematic effects');
      }

      if (chosen && d.start_time >= lastInsertedEnd + 1.5) {
        const start = Math.max(0, Number(d.start_time) - 0.3);
        const end = start + Math.min(3.5, Number(chosen.duration || 2.0));
        lastInsertedEnd = end;
        recommendations.push({ asset: chosen, start, end });
      }
    }

    // Ensure at least 1 intro transition SFX if movie had no keyword matches
    if (recommendations.length === 0) {
      const transition = byCat.get('Transitions & cinematic effects') || sfxAssets[0];
      recommendations.push({
        asset: transition,
        start: 0.5,
        end: 0.5 + Number(transition.duration || 1.5),
      });
    }

    const inserted = [];
    for (const rec of recommendations.slice(0, 12)) {
      const clip = await timelineService.addClip(movieId, {
        track_id: sfxTrack.id,
        clip_type: 'sfx',
        title: rec.asset.title,
        asset_id: rec.asset.id,
        source_path: rec.asset.file_path,
        start_time: Number(rec.start.toFixed(2)),
        end_time: Number(rec.end.toFixed(2)),
        volume: 0.65,
        fade_in: 0.15,
        fade_out: 0.2,
        color: '#f59e0b',
        metadata: { category: rec.asset.category, autoRecommended: true },
      });
      inserted.push(clip);
    }

    return { insertedCount: inserted.length, clips: inserted };
  }

  /**
   * Analyze movie dialogue mood & duration, and insert licensed Background Music onto Track 4
   * with AI ducking metadata.
   */
  async analyzeAndRecommendMusic(movieId, userId, preferredMood = null) {
    ensureBuiltInAudioAssets();
    const tracks = await timelineService.ensureDefaultTracks(movieId);
    const bgmTrack = tracks.find((t) => t.track_type === 'background_music');
    if (!bgmTrack) throw new Error('Background music track not found');

    const movieRows = await query('SELECT duration FROM movies WHERE id = ? LIMIT 1', [movieId]);
    const movieDuration = Math.max(15, Number(movieRows[0]?.duration || 60));

    const dialogues = await query(
      'SELECT original_text, khmer_text FROM dialogues WHERE movie_id = ?',
      [movieId]
    );
    const allText = dialogues.map((d) => `${d.original_text || ''} ${d.khmer_text || ''}`).join(' ').toLowerCase();

    let targetCategory = preferredMood || 'Cinematic';
    if (!preferredMood) {
      if (/love|kiss|heart|ស្រឡាញ់|បេះដូង/.test(allText)) targetCategory = 'Romantic';
      else if (/fight|chase|gun|run|វាយ|រត់/.test(allText)) targetCategory = 'Action';
      else if (/cry|miss|goodbye|យំ|លា/.test(allText)) targetCategory = 'Sad';
      else if (/secret|murder|who|សម្ងាត់/.test(allText)) targetCategory = 'Suspense';
      else if (/funny|laugh|សើច/.test(allText)) targetCategory = 'Comedy';
      else if (/ghost|dark|blood|ខ្មោច/.test(allText)) targetCategory = 'Horror';
    }

    const musicRows = await query(
      `SELECT b.*, l.license_type, l.commercial_use, l.attribution_required
       FROM background_music_assets b
       LEFT JOIN audio_licenses l ON l.id = b.license_id
       WHERE b.category = ?
       LIMIT 1`,
      [targetCategory]
    );
    let chosen = musicRows[0];
    if (!chosen) {
      const fallback = await query('SELECT * FROM background_music_assets ORDER BY id ASC LIMIT 1');
      chosen = fallback[0];
    }
    if (!chosen) throw new Error('No background music assets available');

    const clip = await timelineService.addClip(movieId, {
      track_id: bgmTrack.id,
      clip_type: 'bgm',
      title: `${chosen.title} (${chosen.category})`,
      asset_id: chosen.id,
      source_path: chosen.file_path,
      start_time: 0,
      end_time: Math.min(movieDuration, Number(chosen.duration || 16) * 2),
      volume: 0.25,
      fade_in: 1.0,
      fade_out: 1.5,
      color: '#8b5cf6',
      metadata: {
        category: chosen.category,
        mood: chosen.mood,
        aiDucking: true,
        duckedVolume: 0.15,
        normalVolume: 0.4,
      },
    });

    return { category: targetCategory, music: chosen, clip };
  }
}

module.exports = new SmartAudioService();
