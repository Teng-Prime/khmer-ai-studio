const { query } = require('../config/database');
const { startAudioExtractJob } = require('./audioExtractJob');
const { startTranscribeJob } = require('./transcribeJob');
const { startTranslateJob } = require('./translateJob');
const { startTtsJob } = require('./ttsJob');
const { runExportJob } = require('./exportJob');
const sseManager = require('../utils/sseManager');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wait for a processing_jobs row to reach completed or failed, respecting pause/cancel flags.
 */
async function waitForProcessingJob(jobId, libraryId) {
  while (true) {
    const libRows = await query(
      'SELECT pipeline_paused, pipeline_cancelled FROM movie_library WHERE id = ? LIMIT 1',
      [libraryId]
    );
    if (libRows[0]?.pipeline_cancelled) {
      throw new Error('Pipeline cancelled by user');
    }
    while (libRows[0]?.pipeline_paused) {
      await sleep(1500);
      const check = await query(
        'SELECT pipeline_paused, pipeline_cancelled FROM movie_library WHERE id = ? LIMIT 1',
        [libraryId]
      );
      if (check[0]?.pipeline_cancelled) throw new Error('Pipeline cancelled by user');
      if (!check[0]?.pipeline_paused) break;
    }

    const rows = await query('SELECT status, error_message FROM processing_jobs WHERE id = ? LIMIT 1', [jobId]);
    const job = rows[0];
    if (!job) throw new Error(`Processing job ${jobId} not found`);
    if (job.status === 'completed') return;
    if (job.status === 'failed') throw new Error(job.error_message || `Job ${jobId} failed`);

    await sleep(1200);
  }
}

async function updateLibraryState(libraryId, movieId, processingStatus, progress) {
  await query(
    'UPDATE movie_library SET processing_status = ?, progress = ?, error_message = NULL WHERE id = ?',
    [processingStatus, progress, libraryId]
  );
  if (movieId) {
    sseManager.emitProgress(movieId, {
      movieId,
      libraryId,
      stage: processingStatus,
      progress,
    });
  }
}

/**
 * One-Click Khmer Dubbing Orchestrator:
 * audioExtractJob -> transcribeJob -> translateJob -> ttsJob -> exportJob
 */
async function startOneClickDubbing(libraryItem, userId, options = {}) {
  const libraryId = libraryItem.id;
  if (!libraryItem.movie_id) {
    throw new Error('Library item has no associated movie record');
  }

  const movieRows = await query('SELECT * FROM movies WHERE id = ? LIMIT 1', [libraryItem.movie_id]);
  const movie = movieRows[0];
  if (!movie) {
    throw new Error('Movie record not found');
  }

  await query(
    "UPDATE movie_library SET processing_status = 'waiting', progress = 0, pipeline_paused = FALSE, pipeline_cancelled = FALSE, error_message = NULL WHERE id = ?",
    [libraryId]
  );

  // Run sequential pipeline asynchronously
  (async () => {
    try {
      // 1. Extract Audio
      await updateLibraryState(libraryId, movie.id, 'extracting_audio', 10);
      const extract = await startAudioExtractJob(movie);
      await waitForProcessingJob(extract.jobId, libraryId);

      // 2. Transcribe
      await updateLibraryState(libraryId, movie.id, 'transcribing', 30);
      const transcribe = await startTranscribeJob(movie, { language: options.sourceLanguage || libraryItem.original_language });
      await waitForProcessingJob(transcribe.jobId, libraryId);

      // 3. Translate to Khmer
      await updateLibraryState(libraryId, movie.id, 'translating', 50);
      const translate = await startTranslateJob(movie, options.style || 'natural');
      await waitForProcessingJob(translate.jobId, libraryId);

      // 4. Generate Khmer Voices
      await updateLibraryState(libraryId, movie.id, 'generating_voices', 70);
      const tts = await startTtsJob(movie, { emotion: options.emotion || 'normal', speed: options.speed || 1.0 });
      await waitForProcessingJob(tts.jobId, libraryId);

      // 5. Synchronize & Render Final Movie
      await updateLibraryState(libraryId, movie.id, 'synchronizing', 85);
      const exportOpts = {
        resolution: options.resolution || 'original',
        format: options.format || 'mp4',
        burnSubtitles: Boolean(options.burnSubtitles),
        originalVolume: options.originalVolume ?? 0.15,
      };
      const expRes = await query(
        `INSERT INTO export_jobs (project_id, movie_id, status, progress, options)
         VALUES (?, ?, 'queued', 0, ?)`,
        [movie.project_id, movie.id, JSON.stringify(exportOpts)]
      );
      await updateLibraryState(libraryId, movie.id, 'rendering', 92);
      await runExportJob(expRes.insertId, movie, exportOpts);

      await updateLibraryState(libraryId, movie.id, 'completed', 100);
    } catch (err) {
      await query(
        "UPDATE movie_library SET processing_status = 'failed', error_message = ? WHERE id = ?",
        [err.message, libraryId]
      );
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        libraryId,
        stage: 'failed',
        error: err.message,
      });
    }
  })();

  return { libraryId, movieId: movie.id, status: 'waiting' };
}

module.exports = { startOneClickDubbing };
