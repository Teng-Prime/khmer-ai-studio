const { query } = require('../config/database');
const providerManager = require('../providers/tts/ProviderManager');
const sseManager = require('../utils/sseManager');
const { getUploadPath, generateUniqueFilename } = require('../utils/fileUtils');
const { estimateKhmerDuration } = require('../utils/khmerUtils');

/**
 * Generate Khmer TTS audio for all approved (or translated) dialogues in a movie.
 * Uses each character's voice_provider / voice_id (defaulting to google_cloud_tts / km-KH-Standard-A or B).
 * @param {object} movie
 * @param {object} [options={}]
 * @returns {Promise<{jobId: number, total: number}>}
 */
async function startTtsJob(movie, options = {}) {
  const dialogues = await query(
    `SELECT d.*,
            c.voice_provider AS char_provider,
            c.voice_id AS char_voice_id,
            c.gender AS char_gender
     FROM dialogues d
     LEFT JOIN characters c ON c.id = d.character_id
     WHERE d.movie_id = ?
       AND d.status IN ('approved', 'translated', 'audio_ready')
       AND d.khmer_text IS NOT NULL
       AND d.khmer_text != ''
     ORDER BY d.start_time ASC`,
    [movie.id]
  );

  const jobResult = await query(
    "INSERT INTO processing_jobs (movie_id, job_type, status, progress, started_at) VALUES (?, 'generate_tts', 'running', 0, NOW())",
    [movie.id]
  );
  const jobId = jobResult.insertId;

  await query("UPDATE movies SET status = 'generating_tts' WHERE id = ?", [movie.id]);
  await query("UPDATE projects SET status = 'processing' WHERE id = ?", [movie.project_id]);

  sseManager.emitProgress(movie.id, {
    movieId: movie.id,
    jobId,
    stage: 'generate_tts',
    status: 'running',
    progress: 0,
    total: dialogues.length,
  });

  (async () => {
    const ttsDir = getUploadPath('tts');
    const googleProvider = providerManager.getProvider('google_cloud_tts');
    const defaultEmotion = options.emotion || 'normal';
    const defaultSpeed = Number(options.speed) || 1.0;

    try {
      if (dialogues.length === 0) {
        throw new Error('No translated or approved Khmer dialogues found for TTS generation.');
      }

      let completed = 0;
      for (const d of dialogues) {
        const providerName = options.provider || d.char_provider || 'google_cloud_tts';
        const fallbackVoice = d.char_gender === 'male' ? 'km-KH-Standard-B' : 'km-KH-Standard-A';
        const voiceId = d.char_voice_id || fallbackVoice;

        await query("UPDATE dialogues SET status = 'generating_audio' WHERE id = ?", [d.id]);

        const { buffer } = await providerManager.synthesizeKhmer(
          d.khmer_text,
          providerName,
          voiceId,
          defaultEmotion,
          { speed: defaultSpeed }
        );

        const filename = generateUniqueFilename(`dialogue_${d.id}`, '.mp3');
        await googleProvider.saveAudioFile(buffer, filename, ttsDir);
        const duration = estimateKhmerDuration(d.khmer_text, defaultSpeed);

        await query(
          `INSERT INTO tts_audio (dialogue_id, character_id, audio_filename, duration, emotion, speed, pitch, provider)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
          [d.id, d.character_id || null, filename, duration, defaultEmotion, defaultSpeed, providerName]
        );
        await query("UPDATE dialogues SET status = 'audio_ready' WHERE id = ?", [d.id]);

        completed += 1;
        const progress = Math.round((completed / dialogues.length) * 100);
        await query('UPDATE processing_jobs SET progress = ? WHERE id = ?', [progress, jobId]);
        sseManager.emitProgress(movie.id, {
          movieId: movie.id,
          jobId,
          stage: 'generate_tts',
          status: 'running',
          progress,
          completed,
          total: dialogues.length,
        });
      }

      await query(
        "UPDATE processing_jobs SET status = 'completed', progress = 100, completed_at = NOW() WHERE id = ?",
        [jobId]
      );
      await query("UPDATE movies SET status = 'uploaded' WHERE id = ?", [movie.id]);

      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'generate_tts',
        status: 'completed',
        progress: 100,
      });
    } catch (err) {
      await query(
        "UPDATE processing_jobs SET status = 'failed', error_message = ?, completed_at = NOW() WHERE id = ?",
        [err.message, jobId]
      );
      await query("UPDATE movies SET status = 'error' WHERE id = ?", [movie.id]);
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'generate_tts',
        status: 'failed',
        error: err.message,
      });
    }
  })();

  return { jobId, total: dialogues.length };
}

module.exports = { startTtsJob };
