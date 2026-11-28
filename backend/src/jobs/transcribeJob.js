const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const sttService = require('../services/sttService');
const ffmpegService = require('../services/ffmpegService');
const sseManager = require('../utils/sseManager');
const { getUploadPath } = require('../utils/fileUtils');

const CHARACTER_COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];

/**
 * Run Whisper STT transcription & heuristic speaker detection for a movie.
 * Auto-creates characters and dialogues rows in MySQL.
 * @param {object} movie
 * @param {object} [options={}]
 * @returns {Promise<{jobId: number}>}
 */
async function startTranscribeJob(movie, options = {}) {
  const jobResult = await query(
    "INSERT INTO processing_jobs (movie_id, job_type, status, progress, started_at) VALUES (?, 'transcribe', 'running', 0, NOW())",
    [movie.id]
  );
  const jobId = jobResult.insertId;

  await query("UPDATE movies SET status = 'transcribing' WHERE id = ?", [movie.id]);
  await query("UPDATE projects SET status = 'processing' WHERE id = ?", [movie.project_id]);

  sseManager.emitProgress(movie.id, {
    movieId: movie.id,
    jobId,
    stage: 'transcribe',
    status: 'running',
    progress: 0,
  });

  (async () => {
    try {
      const audioDir = getUploadPath('audio');
      const moviesDir = getUploadPath('movies');
      const wavPath = path.join(audioDir, `movie_${movie.id}.wav`);

      if (!fs.existsSync(wavPath)) {
        const videoPath = path.join(moviesDir, movie.stored_filename);
        if (!fs.existsSync(videoPath)) {
          throw new Error('Audio WAV and source video not found');
        }
        await ffmpegService.extractAudio(videoPath, wavPath);
      }

      const result = await sttService.transcribe(
        wavPath,
        async (pct) => {
          const progress = Math.min(85, Math.round(pct * 0.85));
          await query('UPDATE processing_jobs SET progress = ? WHERE id = ?', [progress, jobId]);
          sseManager.emitProgress(movie.id, {
            movieId: movie.id,
            jobId,
            stage: 'transcribe',
            status: 'running',
            progress,
          });
        },
        options.language || null
      );

      // Clear previous auto-generated dialogues/characters if re-transcribing
      await query('DELETE FROM dialogues WHERE movie_id = ?', [movie.id]);
      await query('DELETE FROM characters WHERE movie_id = ?', [movie.id]);

      const speakerNames = [...new Set(result.segments.map((s) => s.speaker || 'speaker_1'))];
      const speakerIdMap = new Map();

      for (let i = 0; i < speakerNames.length; i++) {
        const spk = speakerNames[i];
        const isFemale = i % 2 === 0;
        const charRes = await query(
          `INSERT INTO characters (movie_id, name, gender, voice_style, voice_provider, voice_id, color)
           VALUES (?, ?, ?, ?, 'google_cloud_tts', ?, ?)`,
          [
            movie.id,
            `តួអង្គ ${i + 1} (${spk})`,
            isFemale ? 'female' : 'male',
            isFemale ? 'female_soft' : 'male_deep',
            isFemale ? 'km-KH-Standard-A' : 'km-KH-Standard-B',
            CHARACTER_COLORS[i % CHARACTER_COLORS.length],
          ]
        );
        speakerIdMap.set(spk, charRes.insertId);
      }

      for (const seg of result.segments) {
        const characterId = speakerIdMap.get(seg.speaker || 'speaker_1') || null;
        await query(
          `INSERT INTO dialogues (movie_id, character_id, start_time, end_time, original_text, original_language, status)
           VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
          [movie.id, characterId, seg.start, seg.end, seg.text, result.language]
        );
      }

      await query(
        'UPDATE projects SET source_language = ?, total_dialogues = ? WHERE id = ?',
        [result.language, result.segments.length, movie.project_id]
      );

      await query(
        "UPDATE processing_jobs SET status = 'completed', progress = 100, completed_at = NOW() WHERE id = ?",
        [jobId]
      );
      await query("UPDATE movies SET status = 'uploaded' WHERE id = ?", [movie.id]);

      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'transcribe',
        status: 'completed',
        progress: 100,
        language: result.language,
        totalDialogues: result.segments.length,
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
        stage: 'transcribe',
        status: 'failed',
        error: err.message,
      });
    }
  })();

  return { jobId };
}

module.exports = { startTranscribeJob };
