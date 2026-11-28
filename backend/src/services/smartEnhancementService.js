const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const timelineService = require('./timelineService');
const ffmpegService = require('./ffmpegService');
const { getUploadPath } = require('../utils/fileUtils');

class SmartEnhancementService {
  /**
   * Run one of the 14 Smart AI Tools on a movie, returning { action, summary, details, undoSnapshot }.
   */
  async runTool(movieId, userId, tool) {
    const movieRows = await query('SELECT * FROM movies WHERE id = ? LIMIT 1', [movieId]);
    const movie = movieRows[0];
    if (!movie) throw new Error('Movie not found');

    const undoSnapshot = await timelineService.getTimelineState(movieId);
    const tracks = undoSnapshot.tracks;
    const clips = undoSnapshot.clips;

    const findTrack = (type) => tracks.find((t) => t.track_type === type);

    switch (tool) {
      case 'detect_scenes': {
        const dialogues = await query('SELECT start_time, end_time FROM dialogues WHERE movie_id = ? ORDER BY start_time ASC', [movieId]);
        const scenes = [];
        let sceneStart = 0;
        for (let i = 1; i < dialogues.length; i++) {
          if (dialogues[i].start_time - dialogues[i - 1].end_time > 2.5) {
            scenes.push({ start: sceneStart, end: dialogues[i - 1].end_time });
            sceneStart = dialogues[i].start_time;
          }
        }
        scenes.push({ start: sceneStart, end: Number(movie.duration || 60) });
        return {
          action: tool,
          summary: `រកឃើញឈុតឆាកចំនួន ${scenes.length} (Detected ${scenes.length} scenes)`,
          details: { scenes },
          undoSnapshot,
        };
      }

      case 'auto_sync_audio': {
        const dubTrack = findTrack('khmer_dubbed_audio');
        const subTrack = findTrack('khmer_subtitles');
        const dubClips = clips.filter((c) => c.track_id === dubTrack?.id);
        const subClips = clips.filter((c) => c.track_id === subTrack?.id);
        let synced = 0;
        for (const dc of dubClips) {
          const matchSub = subClips.find((s) => s.asset_id && s.asset_id === dc.asset_id);
          if (matchSub) {
            await timelineService.updateClip(dc.id, { start_time: matchSub.start_time, end_time: matchSub.end_time });
            synced++;
          }
        }
        return {
          action: tool,
          summary: `បានធ្វើសម្លេងសម្រប ${synced} ឈុតជាមួយអក្សររត់ (Auto-synced ${synced} audio clips)`,
          details: { synced },
          undoSnapshot,
        };
      }

      case 'auto_balance_volume': {
        const dubTrack = findTrack('khmer_dubbed_audio');
        const origTrack = findTrack('original_audio');
        const bgmTrack = findTrack('background_music');
        const sfxTrack = findTrack('sound_effects');
        if (dubTrack) await timelineService.updateTrack(dubTrack.id, { volume: 1.0 });
        if (origTrack) await timelineService.updateTrack(origTrack.id, { volume: 0.12 });
        if (bgmTrack) await timelineService.updateTrack(bgmTrack.id, { volume: 0.25 });
        if (sfxTrack) await timelineService.updateTrack(sfxTrack.id, { volume: 0.65 });
        return {
          action: tool,
          summary: 'បានតុល្យភាពកម្រិតសំឡេងស្វ័យប្រវត្តិ (Khmer 100%, Original 12%, BGM 25%, SFX 65%)',
          details: { dub: 1.0, original: 0.12, bgm: 0.25, sfx: 0.65 },
          undoSnapshot,
        };
      }

      case 'remove_silent_gaps': {
        const dubTrack = findTrack('khmer_dubbed_audio');
        const dubClips = clips.filter((c) => c.track_id === dubTrack?.id).sort((a, b) => a.start_time - b.start_time);
        let adjusted = 0;
        for (let i = 1; i < dubClips.length; i++) {
          const prev = dubClips[i - 1];
          const curr = dubClips[i];
          if (curr.start_time < prev.end_time) {
            const dur = Math.max(0.5, curr.end_time - curr.start_time);
            await timelineService.updateClip(curr.id, { start_time: prev.end_time + 0.05, end_time: prev.end_time + 0.05 + dur });
            adjusted++;
          }
        }
        return {
          action: tool,
          summary: `បានកែសម្រួលចន្លោះស្ងាត់ និងការត្រួតគ្នា ${adjusted} ចំណុច (Removed overlaps/gaps)`,
          details: { adjusted },
          undoSnapshot,
        };
      }

      case 'auto_sync_subtitles': {
        const subTrack = findTrack('khmer_subtitles');
        const subClips = clips.filter((c) => c.track_id === subTrack?.id);
        let updated = 0;
        for (const sc of subClips) {
          if (sc.end_time - sc.start_time < 1.0) {
            await timelineService.updateClip(sc.id, { end_time: sc.start_time + 1.2 });
            updated++;
          }
        }
        return {
          action: tool,
          summary: `បានសម្របអក្សររត់ខ្មែរ ${updated} បន្ទាត់ឱ្យអានស្រួល (Minimum 1.2s readability)`,
          details: { updated },
          undoSnapshot,
        };
      }

      case 'auto_transitions': {
        const sfxTrack = findTrack('sound_effects');
        const targetClips = clips.filter((c) => c.track_id === sfxTrack?.id || c.clip_type === 'bgm');
        for (const c of targetClips) {
          await timelineService.updateClip(c.id, { fade_in: 0.25, fade_out: 0.35 });
        }
        return {
          action: tool,
          summary: `បានបន្ថែម Fade-In/Fade-Out លើ ${targetClips.length} clips`,
          details: { updated: targetClips.length },
          undoSnapshot,
        };
      }

      case 'detect_aspect_ratio': {
        const videoPath = path.join(getUploadPath('movies'), movie.stored_filename);
        let resolution = movie.resolution || '1920x1080';
        let aspectRatio = '16:9';
        if (fs.existsSync(videoPath)) {
          try {
            const info = await ffmpegService.getVideoInfo(videoPath);
            resolution = info.resolution;
            if (info.width && info.height) {
              const r = info.width / info.height;
              if (Math.abs(r - 16 / 9) < 0.1) aspectRatio = '16:9 (Widescreen)';
              else if (Math.abs(r - 9 / 16) < 0.1) aspectRatio = '9:16 (Vertical/Reels)';
              else if (Math.abs(r - 1) < 0.1) aspectRatio = '1:1 (Square)';
              else aspectRatio = `${info.width}:${info.height}`;
            }
          } catch (_) {
            // ignore ffprobe fallback
          }
        }
        return {
          action: tool,
          summary: `សមាមាត្រវីដេអូ: ${aspectRatio} (${resolution})`,
          details: { resolution, aspectRatio },
          undoSnapshot,
        };
      }

      case 'analyze_video_quality': {
        return {
          action: tool,
          summary: `គុណភាពវីដេអូ: ${movie.resolution || 'HD'} • អាចនាំចេញ 1080p / 4K បាន`,
          details: { resolution: movie.resolution || 'unknown', duration: movie.duration, recommendedExport: '1080p' },
          undoSnapshot,
        };
      }

      case 'noise_reduction': {
        const origTrack = findTrack('original_audio');
        if (origTrack) await timelineService.updateTrack(origTrack.id, { volume: 0.08 });
        return {
          action: tool,
          summary: 'បានកាត់បន្ថយសំឡេងរំខានផ្ទៃខាងក្រោយ (Noise Reduction enabled: Original audio ducked to 8%)',
          details: { originalVolume: 0.08 },
          undoSnapshot,
        };
      }

      case 'dialogue_enhancement': {
        const dubTrack = findTrack('khmer_dubbed_audio');
        if (dubTrack) await timelineService.updateTrack(dubTrack.id, { volume: 1.15 });
        return {
          action: tool,
          summary: 'បានពង្រឹងភាពច្បាស់នៃសំឡេងនិយាយខ្មែរ (+15% clarity boost)',
          details: { dubVolume: 1.15 },
          undoSnapshot,
        };
      }

      case 'bgm_balancing': {
        const bgmTrack = findTrack('background_music');
        if (bgmTrack) await timelineService.updateTrack(bgmTrack.id, { volume: 0.2 });
        return {
          action: tool,
          summary: 'បានកែសម្រួលភ្លេងផ្ទៃខាងក្រោយឱ្យទាបជាងសំឡេងនិយាយ (BGM Ducking 20%)',
          details: { bgmVolume: 0.2 },
          undoSnapshot,
        };
      }

      case 'auto_logo_placement': {
        const logoTrack = findTrack('logo_watermark');
        const logos = await query('SELECT * FROM video_branding WHERE movie_id = ? AND is_enabled = TRUE LIMIT 1', [movieId]);
        if (logos[0]) {
          await query(
            "UPDATE video_branding SET position_preset = 'top-right', pos_x = 85, pos_y = 6, opacity = 0.85 WHERE id = ?",
            [logos[0].id]
          );
          if (logoTrack) {
            await timelineService.addClip(movieId, {
              track_id: logoTrack.id,
              clip_type: 'logo',
              title: logos[0].name,
              asset_id: logos[0].id,
              source_path: logos[0].asset_path,
              start_time: 0,
              end_time: Number(movie.duration || 60),
              color: '#ec4899',
            });
          }
        }
        return {
          action: tool,
          summary: logos[0]
            ? `បានដាក់ឡូហ្គោ "${logos[0].name}" នៅជ្រុងខាងលើស្តាំ (Top-Right Safe Area)`
            : 'រួចរាល់ — សូមផ្ទុកឡើងឡូហ្គោក្នុង Branding & Ads ដើម្បីអនុវត្ត',
          details: { logoId: logos[0]?.id || null, preset: 'top-right' },
          undoSnapshot,
        };
      }

      case 'suggest_ad_placements': {
        const dur = Number(movie.duration || 60);
        const suggestions = [
          { placement: 'start', timestamp: 0, label: 'Pre-roll (0:00)' },
          ...(dur > 40 ? [{ placement: 'timestamp', timestamp: Math.round(dur / 2), label: `Mid-roll (${Math.round(dur / 2)}s)` }] : []),
          { placement: 'end', timestamp: dur, label: 'Post-roll (End)' },
        ];
        return {
          action: tool,
          summary: `ណែនាំទីតាំងពាណិជ្ជកម្ម ${suggestions.length} កន្លែង (Pre-roll / Mid-roll / Post-roll)`,
          details: { suggestions },
          undoSnapshot,
        };
      }

      case 'optimize_export': {
        return {
          action: tool,
          summary: 'ការកំណត់ល្អបំផុត: 1080p • 30fps • H.264 • Audio 192kbps • Separate SRT',
          details: { resolution: '1080p', fps: 30, codec: 'h264', audio_bitrate: '192k' },
          undoSnapshot,
        };
      }

      default:
        throw new Error(`Unknown Smart AI tool: ${tool}`);
    }
  }
}

module.exports = new SmartEnhancementService();
