const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const ffmpegService = require('../services/ffmpegService');
const sseManager = require('../utils/sseManager');
const { getUploadPath } = require('../utils/fileUtils');

/**
 * Run audio extraction & video metadata probing for a movie.
 * @param {object} movie
 * @returns {Promise<{jobId: number}>}
 */
async function startAudioExtractJob(movie) {
  const jobResult = await query(
    "INSERT INTO processing_jobs (movie_id, job_type, status, progress, started_at) VALUES (?, 'extract_audio', 'running', 0, NOW())",
    [movie.id]
  );
  const jobId = jobResult.insertId;

  await query("UPDATE movies SET status = 'extracting' WHERE id = ?", [movie.id]);
  await query("UPDATE projects SET status = 'processing' WHERE id = ?", [movie.project_id]);

  sseManager.emitProgress(movie.id, {
    movieId: movie.id,
    jobId,
    stage: 'extract_audio',
    status: 'running',
    progress: 0,
  });

  // Run asynchronously in background
  (async () => {
    try {
      const moviesDir = getUploadPath('movies');
      const audioDir = getUploadPath('audio');
      const inputPath = path.join(moviesDir, movie.stored_filename);
      const outputWavPath = path.join(audioDir, `movie_${movie.id}.wav`);

      if (!fs.existsSync(inputPath)) {
        throw new Error(`Movie file not found on disk: ${movie.stored_filename}`);
      }

      // 1. Probe video info
      const info = await ffmpegService.getVideoInfo(inputPath);
      await query(
        'UPDATE movies SET duration = ?, resolution = ? WHERE id = ?',
        [info.duration || null, info.resolution || null, movie.id]
      );
      await query('UPDATE processing_jobs SET progress = 15 WHERE id = ?', [jobId]);
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'extract_audio',
        status: 'running',
        progress: 15,
        duration: info.duration,
        resolution: info.resolution,
      });

      // 2. Extract 16kHz mono WAV for Whisper STT
      await ffmpegService.extractAudio(inputPath, outputWavPath, async (pct) => {
        const overall = 15 + Math.round(pct * 0.85);
        await query('UPDATE processing_jobs SET progress = ? WHERE id = ?', [overall, jobId]);
        sseManager.emitProgress(movie.id, {
          movieId: movie.id,
          jobId,
          stage: 'extract_audio',
          status: 'running',
          progress: overall,
        });
      });

      await query(
        "UPDATE processing_jobs SET status = 'completed', progress = 100, completed_at = NOW() WHERE id = ?",
        [jobId]
      );
      await query("UPDATE movies SET status = 'uploaded' WHERE id = ?", [movie.id]);

      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'extract_audio',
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
        stage: 'extract_audio',
        status: 'failed',
        error: err.message,
      });
    }
  })();

  return { jobId };
}

module.exports = { startAudioExtractJob };
