const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const audioMixService = require('../services/audioMixService');
const subtitleService = require('../services/subtitleService');
const exportService = require('../services/exportService');
const sseManager = require('../utils/sseManager');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

/**
 * Run full export pipeline: audioMixService + subtitleService + exportService.
 * @param {number} exportJobId
 * @param {object} movie
 * @param {object} [options={}]
 * @returns {Promise<void>}
 */
async function runExportJob(exportJobId, movie, options = {}) {
  const {
    resolution = 'original',
    format = 'mp4',
    burnSubtitles = false,
    originalVolume = 0.15,
    fontSize = 28,
    fontColor = 'white',
  } = options;

  const exportsDir = getUploadPath('exports');
  const audioDir = getUploadPath('audio');
  const moviesDir = getUploadPath('movies');
  const tempDir = getUploadPath('temp');
  const tempFiles = [];

  try {
    await query("UPDATE export_jobs SET status = 'processing', progress = 5 WHERE id = ?", [exportJobId]);
    await query("UPDATE movies SET status = 'exporting' WHERE id = ?", [movie.id]);
    sseManager.emitProgress(movie.id, { movieId: movie.id, stage: 'export', jobId: exportJobId, progress: 5 });

    // Subtitle-only export (SRT or VTT)
    if (format === 'srt' || format === 'vtt') {
      const dialogues = await query(
        'SELECT id, start_time, end_time, khmer_text, original_text FROM dialogues WHERE movie_id = ? ORDER BY start_time ASC',
        [movie.id]
      );
      const content = format === 'vtt'
        ? subtitleService.generateVTT(dialogues)
        : subtitleService.generateSRT(dialogues);
      const outName = generateUniqueFilename(`khmer_sub_${movie.id}`, `.${format}`);
      await fs.promises.writeFile(path.join(exportsDir, outName), content, 'utf8');

      await query(
        "UPDATE export_jobs SET status = 'completed', progress = 100, output_filename = ? WHERE id = ?",
        [outName, exportJobId]
      );
      await query("UPDATE movies SET status = 'completed' WHERE id = ?", [movie.id]);
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        stage: 'export',
        jobId: exportJobId,
        progress: 100,
        status: 'completed',
        outputFilename: outName,
      });
      return;
    }

    // Fetch dialogues with latest TTS audio
    const dialoguesWithAudio = await query(
      `SELECT d.id, d.start_time, d.end_time, d.khmer_text, d.original_text, t.audio_filename
       FROM dialogues d
       LEFT JOIN tts_audio t ON t.id = (
         SELECT t2.id FROM tts_audio t2 WHERE t2.dialogue_id = d.id ORDER BY t2.created_at DESC LIMIT 1
       )
       WHERE d.movie_id = ?
       ORDER BY d.start_time ASC`,
      [movie.id]
    );

    const inputVideoPath = path.join(moviesDir, movie.stored_filename);
    const mixedAudioPath = path.join(audioDir, `movie_${movie.id}_mixed.aac`);
    const khmerOnlyPath = path.join(audioDir, `movie_${movie.id}_khmer_only.mp3`);

    const hasTtsClips = dialoguesWithAudio.some((d) => Boolean(d.audio_filename));
    let resolvedMixedAudio = null;

    if (hasTtsClips) {
      await query("UPDATE movies SET status = 'mixing' WHERE id = ?", [movie.id]);
      const mixResult = await audioMixService.synchronizeAndMix(
        movie.id,
        dialoguesWithAudio,
        inputVideoPath,
        mixedAudioPath,
        { khmerOnlyPath, originalVolume }
      );
      resolvedMixedAudio = mixResult.mixedAudioPath;

      await query('UPDATE export_jobs SET progress = 30 WHERE id = ?', [exportJobId]);
      sseManager.emitProgress(movie.id, { movieId: movie.id, stage: 'export', jobId: exportJobId, progress: 30 });
    }

    // Khmer voice-only audio export
    if (format === 'khmer_audio' || format === 'mp3') {
      if (!fs.existsSync(khmerOnlyPath)) {
        throw new Error('No Khmer TTS audio generated yet to export.');
      }
      const outName = generateUniqueFilename(`khmer_voice_${movie.id}`, '.mp3');
      fs.copyFileSync(khmerOnlyPath, path.join(exportsDir, outName));

      await query(
        "UPDATE export_jobs SET status = 'completed', progress = 100, output_filename = ? WHERE id = ?",
        [outName, exportJobId]
      );
      await query("UPDATE movies SET status = 'completed' WHERE id = ?", [movie.id]);
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        stage: 'export',
        jobId: exportJobId,
        progress: 100,
        status: 'completed',
        outputFilename: outName,
      });
      return;
    }

    // Generate SRT if burning subtitles
    let subtitlePath = null;
    if (burnSubtitles) {
      const srtContent = subtitleService.generateSRT(dialoguesWithAudio);
      subtitlePath = path.join(tempDir, `export_${exportJobId}.srt`);
      await fs.promises.writeFile(subtitlePath, srtContent, 'utf8');
      tempFiles.push(subtitlePath);
    }

    await query("UPDATE movies SET status = 'exporting' WHERE id = ?", [movie.id]);
    await exportService.renderFinalMovie(exportJobId, movie, {
      resolution,
      format,
      burnSubtitles,
      subtitlePath,
      mixedAudioPath: resolvedMixedAudio,
      fontSize,
      fontColor,
    });

    await query("UPDATE movies SET status = 'completed' WHERE id = ?", [movie.id]);
    await query("UPDATE projects SET status = 'completed' WHERE id = ?", [movie.project_id]);
  } catch (err) {
    await query(
      "UPDATE export_jobs SET status = 'error', error_message = ? WHERE id = ?",
      [err.message, exportJobId]
    );
    await query("UPDATE movies SET status = 'error' WHERE id = ?", [movie.id]);
    sseManager.emitProgress(movie.id, {
      movieId: movie.id,
      stage: 'export',
      jobId: exportJobId,
      status: 'error',
      error: err.message,
    });
  } finally {
    tempFiles.forEach((f) => deleteFile(f));
  }
}

module.exports = { runExportJob };
