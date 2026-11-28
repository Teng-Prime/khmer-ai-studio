const fs = require('fs');
const path = require('path');
const ffmpegService = require('./ffmpegService');
const { query } = require('../config/database');
const sseManager = require('../utils/sseManager');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

class ExportService {
  /**
   * Render final dubbed movie MP4/MKV combining video + mixed Khmer audio,
   * optionally burning Khmer SRT subtitles and scaling resolution.
   *
   * @param {number} exportJobId
   * @param {object} movie
   * @param {object} options
   * @param {function} [onProgress]
   * @returns {Promise<string>} output filename in uploads/exports/
   */
  async renderFinalMovie(exportJobId, movie, options = {}, onProgress = () => {}) {
    const exportsDir = getUploadPath('exports');
    const tempDir = getUploadPath('temp');
    const moviesDir = getUploadPath('movies');

    const inputVideoPath = path.join(moviesDir, movie.stored_filename);
    if (!fs.existsSync(inputVideoPath)) {
      throw new Error(`Original movie file not found: ${movie.stored_filename}`);
    }

    const {
      resolution = 'original',
      format = 'mp4',
      burnSubtitles = false,
      subtitlePath = null,
      mixedAudioPath = null,
      fontSize = 28,
      fontColor = 'white',
    } = options;

    const ext = format === 'mkv' ? '.mkv' : '.mp4';
    const outputFilename = generateUniqueFilename(`khmer_dub_${movie.id}`, ext);
    const finalOutputPath = path.join(exportsDir, outputFilename);
    const tempFiles = [];

    try {
      let workingVideo = inputVideoPath;

      // Step 1: Replace audio with mixed Khmer audio if available
      if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
        const muxedPath = path.join(tempDir, `muxed_${exportJobId}.mp4`);
        tempFiles.push(muxedPath);
        await ffmpegService.runFFmpeg(
          [
            '-y',
            '-i', workingVideo,
            '-i', mixedAudioPath,
            '-map', '0:v:0',
            '-map', '1:a:0',
            '-c:v', 'copy',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-shortest',
            muxedPath,
          ],
          async (pct) => {
            const p = Math.round(pct * 0.35);
            onProgress(p);
            await query('UPDATE export_jobs SET progress = ? WHERE id = ?', [p, exportJobId]);
            sseManager.emitProgress(movie.id, { stage: 'export', jobId: exportJobId, progress: p });
          }
        );
        workingVideo = muxedPath;
      }

      // Step 2: Optionally burn Khmer subtitles
      if (burnSubtitles && subtitlePath && fs.existsSync(subtitlePath)) {
        const subbedPath = path.join(tempDir, `subbed_${exportJobId}.mp4`);
        tempFiles.push(subbedPath);
        await ffmpegService.burnSubtitles(workingVideo, subtitlePath, subbedPath, fontSize, fontColor);
        workingVideo = subbedPath;
        await query('UPDATE export_jobs SET progress = 65 WHERE id = ?', [exportJobId]);
        sseManager.emitProgress(movie.id, { stage: 'export', jobId: exportJobId, progress: 65 });
      }

      // Step 3: Scale resolution or copy to final export path
      await ffmpegService.convertResolution(workingVideo, finalOutputPath, resolution, async (pct) => {
        const p = 65 + Math.round(pct * 0.35);
        onProgress(p);
        await query('UPDATE export_jobs SET progress = ? WHERE id = ?', [p, exportJobId]);
        sseManager.emitProgress(movie.id, { stage: 'export', jobId: exportJobId, progress: p });
      });

      await query(
        "UPDATE export_jobs SET status = 'completed', progress = 100, output_filename = ? WHERE id = ?",
        [outputFilename, exportJobId]
      );
      sseManager.emitProgress(movie.id, {
        stage: 'export',
        jobId: exportJobId,
        progress: 100,
        status: 'completed',
        outputFilename,
      });

      return outputFilename;
    } finally {
      tempFiles.forEach((f) => deleteFile(f));
    }
  }
}

module.exports = new ExportService();
