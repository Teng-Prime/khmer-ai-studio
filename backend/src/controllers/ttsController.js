const path = require('path');
const { query } = require('../config/database');
const providerManager = require('../providers/tts/ProviderManager');
const sseManager = require('../utils/sseManager');
const { getUploadPath, generateUniqueFilename } = require('../utils/fileUtils');
const { estimateKhmerDuration } = require('../utils/khmerUtils');

/**
 * POST /api/tts/synthesize/:dialogueId
 * Generate Khmer TTS audio for a single dialogue.
 */
async function synthesizeDialogue(req, res, next) {
  try {
    const dialogueId = Number(req.params.dialogueId || req.body.dialogueId);
    const {
      provider = 'google_cloud_tts',
      voiceId,
      emotion = 'normal',
      speed = 1.0,
      pitch = 0.0,
    } = req.body;

    const rows = await query(
      `SELECT d.*, c.voice_id AS character_voice_id, c.voice_provider AS character_voice_provider,
              m.id AS movie_id, p.user_id
       FROM dialogues d
       INNER JOIN movies m ON m.id = d.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       LEFT JOIN characters c ON c.id = d.character_id
       WHERE d.id = ? AND p.user_id = ?
       LIMIT 1`,
      [dialogueId, req.user.id]
    );

    const dialogue = rows[0];
    if (!dialogue) {
      return res.status(404).json({ success: false, message: 'Dialogue not found' });
    }

    const text = (dialogue.khmer_text || '').trim();
    if (!text) {
      return res.status(400).json({ success: false, message: 'Dialogue has no Khmer text to synthesize' });
    }

    const targetProvider = provider || dialogue.character_voice_provider || 'google_cloud_tts';
    const targetVoice = voiceId || dialogue.character_voice_id || 'km-KH-Standard-A';

    await query("UPDATE dialogues SET status = 'generating_audio' WHERE id = ?", [dialogueId]);

    const { buffer, warning } = await providerManager.synthesizeKhmer(
      text,
      targetProvider,
      targetVoice,
      emotion,
      { speed, pitch }
    );

    const filename = generateUniqueFilename(`dialogue_${dialogueId}`, '.mp3');
    const ttsDir = getUploadPath('tts');
    const googleProvider = providerManager.getProvider('google_cloud_tts');
    await googleProvider.saveAudioFile(buffer, filename, ttsDir);

    const duration = estimateKhmerDuration(text, speed);

    await query(
      `INSERT INTO tts_audio (dialogue_id, character_id, audio_filename, duration, emotion, speed, pitch, provider)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [dialogueId, dialogue.character_id || null, filename, duration, emotion, Number(speed), Number(pitch), targetProvider]
    );

    await query("UPDATE dialogues SET status = 'audio_ready' WHERE id = ?", [dialogueId]);

    res.json({
      success: true,
      warning,
      data: {
        dialogueId,
        audioFilename: filename,
        audioUrl: `/uploads/tts/${filename}`,
        duration,
        emotion,
        provider: targetProvider,
        voiceId: targetVoice,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/tts/synthesize-all/:movieId
 * Queue/process TTS generation for all approved dialogues in a movie.
 */
async function synthesizeAll(req, res, next) {
  try {
    const movieId = Number(req.params.movieId || req.body.movieId);
    const { provider = 'google_cloud_tts', emotion = 'normal', speed = 1.0 } = req.body;

    const movieRows = await query(
      `SELECT m.* FROM movies m
       INNER JOIN projects p ON p.id = m.project_id
       WHERE m.id = ? AND p.user_id = ? LIMIT 1`,
      [movieId, req.user.id]
    );
    if (!movieRows[0]) {
      return res.status(404).json({ success: false, message: 'Movie not found' });
    }

    const dialogues = await query(
      `SELECT d.*, c.voice_id AS character_voice_id
       FROM dialogues d
       LEFT JOIN characters c ON c.id = d.character_id
       WHERE d.movie_id = ? AND d.status IN ('approved', 'translated') AND d.khmer_text IS NOT NULL AND d.khmer_text != ''
       ORDER BY d.start_time ASC`,
      [movieId]
    );

    if (dialogues.length === 0) {
      return res.json({ success: true, queued: 0, message: 'No approved dialogues ready for TTS' });
    }

    const jobResult = await query(
      "INSERT INTO processing_jobs (movie_id, job_type, status, progress, started_at) VALUES (?, 'generate_tts', 'running', 0, NOW())",
      [movieId]
    );
    const jobId = jobResult.insertId;

    // Run asynchronously so HTTP request returns immediately with jobId
    res.status(202).json({
      success: true,
      jobId,
      total: dialogues.length,
      message: `កំពុងបង្កើតសំឡេង AI សម្រាប់ ${dialogues.length} បន្ទាត់សន្ទនា`,
    });

    (async () => {
      const ttsDir = getUploadPath('tts');
      const googleProvider = providerManager.getProvider('google_cloud_tts');
      let completed = 0;

      try {
        for (const d of dialogues) {
          const voiceId = d.character_voice_id || 'km-KH-Standard-A';
          const { buffer } = await providerManager.synthesizeKhmer(
            d.khmer_text,
            provider,
            voiceId,
            emotion,
            { speed }
          );
          const filename = generateUniqueFilename(`dialogue_${d.id}`, '.mp3');
          await googleProvider.saveAudioFile(buffer, filename, ttsDir);
          const duration = estimateKhmerDuration(d.khmer_text, speed);

          await query(
            `INSERT INTO tts_audio (dialogue_id, character_id, audio_filename, duration, emotion, speed, pitch, provider)
             VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
            [d.id, d.character_id || null, filename, duration, emotion, Number(speed), provider]
          );
          await query("UPDATE dialogues SET status = 'audio_ready' WHERE id = ?", [d.id]);

          completed += 1;
          const progress = Math.round((completed / dialogues.length) * 100);
          await query('UPDATE processing_jobs SET progress = ? WHERE id = ?', [progress, jobId]);
          sseManager.emitProgress(movieId, {
            stage: 'generate_tts',
            progress,
            completed,
            total: dialogues.length,
          });
        }

        await query("UPDATE processing_jobs SET status = 'completed', progress = 100, completed_at = NOW() WHERE id = ?", [jobId]);
      } catch (bgErr) {
        await query("UPDATE processing_jobs SET status = 'failed', error_message = ? WHERE id = ?", [bgErr.message, jobId]);
        sseManager.emitProgress(movieId, { stage: 'generate_tts', status: 'failed', error: bgErr.message });
      }
    })();
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/tts/providers
 * List all TTS providers with Khmer support status and available voices.
 */
async function getProviders(req, res, next) {
  try {
    const statuses = await providerManager.getProviderStatus();
    res.json({ success: true, data: statuses });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/tts/test
 * Test a provider with sample Khmer text "សួស្តី! ខ្ញុំជា AI ខ្មែរ".
 */
async function testProvider(req, res, next) {
  try {
    const providerName = req.body.provider || 'google_cloud_tts';
    const provider = providerManager.getProvider(providerName);
    const result = await provider.testConnection();
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
}

/**
 * POST /api/tts/preview
 * Preview a Khmer voice with custom text and emotion. Returns base64 MP3 + audioUrl.
 */
async function previewVoice(req, res, next) {
  try {
    const {
      text = 'សួស្តី! ខ្ញុំជា AI ខ្មែរ',
      provider = 'google_cloud_tts',
      voiceId = 'km-KH-Standard-A',
      emotion = 'normal',
      speed = 1.0,
      pitch = 0.0,
    } = req.body;

    const { buffer, warning } = await providerManager.synthesizeKhmer(
      text,
      provider,
      voiceId,
      emotion,
      { speed, pitch }
    );

    const base64Audio = buffer.toString('base64');
    res.json({
      success: true,
      warning,
      data: {
        audioBase64: `data:audio/mp3;base64,${base64Audio}`,
        bytes: buffer.length,
        provider,
        voiceId,
        emotion,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  synthesizeDialogue,
  synthesizeAll,
  getProviders,
  testProvider,
  previewVoice,
};
