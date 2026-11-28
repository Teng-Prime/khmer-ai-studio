const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const ffmpegService = require('./ffmpegService');
const audioMixService = require('./audioMixService');
const subtitleService = require('./subtitleService');
const sseManager = require('../utils/sseManager');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

const RESOLUTION_BITRATE_KBPS = {
  '720p': 3000,
  '1080p': 6000,
  '2k': 12000,
  '4k': 22000,
};

class ProExportService {
  /**
   * Estimate final exported MP4 file size based on duration, resolution, codec, fps, and audio bitrate.
   */
  estimateSize(movie, options = {}) {
    const duration = Math.max(5, Number(movie?.duration || 60));
    const resolution = options.resolution || '1080p';
    const codec = options.codec || 'h264';
    const fps = Number(options.fps || 30);
    const audioKbps = parseInt(options.audio_bitrate || '192k', 10) || 192;

    let videoKbps = RESOLUTION_BITRATE_KBPS[resolution] || 6000;
    if (codec === 'h265') videoKbps *= 0.65;
    if (fps >= 60) videoKbps *= 1.35;

    const totalKbps = videoKbps + audioKbps;
    const estimatedBytes = Math.round((totalKbps * 1000 * duration) / 8);

    return {
      estimatedBytes,
      estimatedMb: Number((estimatedBytes / (1024 * 1024)).toFixed(2)),
      durationSeconds: duration,
    };
  }

  /**
   * Render final exported movie in video_export_jobs using FFmpeg.
   */
  async renderProExport(exportJobId, movie, options = {}) {
    const exportsDir = getUploadPath('exports');
    const moviesDir = getUploadPath('movies');
    const audioDir = getUploadPath('audio');
    const tempDir = getUploadPath('temp');
    const tempFiles = [];

    const {
      resolution = '1080p',
      fps = 30,
      codec = 'h264',
      audio_bitrate = '192k',
      burn_subtitles = false,
      include_srt = true,
      include_logo = true,
    } = options;

    try {
      await query("UPDATE video_export_jobs SET status = 'processing', progress = 5 WHERE id = ?", [exportJobId]);
      sseManager.emitProgress(movie.id, { movieId: movie.id, stage: 'pro_export', jobId: exportJobId, progress: 5 });

      const inputVideoPath = path.join(moviesDir, movie.stored_filename);
      if (!fs.existsSync(inputVideoPath)) {
        throw new Error(`Source movie file missing: ${movie.stored_filename}`);
      }

      // 1. Generate Khmer SRT if requested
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

      let srtFilename = null;
      let tempSrtPath = null;
      if ((include_srt || burn_subtitles) && dialoguesWithAudio.length > 0) {
        const srtContent = subtitleService.generateSRT(dialoguesWithAudio);
        srtFilename = generateUniqueFilename(`khmer_sub_${movie.id}`, '.srt');
        const exportSrtPath = path.join(exportsDir, srtFilename);
        await fs.promises.writeFile(exportSrtPath, srtContent, 'utf8');
        tempSrtPath = exportSrtPath;
      }

      // 2. Mix Khmer TTS audio if available
      let workingVideo = inputVideoPath;
      const hasTts = dialoguesWithAudio.some((d) => Boolean(d.audio_filename));
      if (hasTts) {
        const mixedAudioPath = path.join(audioDir, `movie_${movie.id}_pro_mixed.aac`);
        await audioMixService.synchronizeAndMix(movie.id, dialoguesWithAudio, inputVideoPath, mixedAudioPath);
        const muxedPath = path.join(tempDir, `pro_mux_${exportJobId}.mp4`);
        tempFiles.push(muxedPath);
        await ffmpegService.runFFmpeg([
          '-y',
          '-i', workingVideo,
          '-i', mixedAudioPath,
          '-map', '0:v:0',
          '-map', '1:a:0',
          '-c:v', 'copy',
          '-c:a', 'aac',
          '-b:a', audio_bitrate,
          '-shortest',
          muxedPath,
        ]);
        workingVideo = muxedPath;
      }

      await query('UPDATE video_export_jobs SET progress = 35 WHERE id = ?', [exportJobId]);
      sseManager.emitProgress(movie.id, { movieId: movie.id, stage: 'pro_export', jobId: exportJobId, progress: 35 });

      // 3. Optional logo overlay
      if (include_logo) {
        const logos = await query(
          "SELECT * FROM video_branding WHERE movie_id = ? AND type IN ('logo','watermark') AND is_enabled = TRUE ORDER BY id DESC LIMIT 1",
          [movie.id]
        );
        if (logos[0]?.asset_path) {
          const logoAbs = path.resolve(__dirname, '../../', logos[0].asset_path.replace(/^\//, ''));
          if (fs.existsSync(logoAbs)) {
            const logoOut = path.join(tempDir, `pro_logo_${exportJobId}.mp4`);
            tempFiles.push(logoOut);
            const xExpr = `W*${(Number(logos[0].pos_x || 85) / 100).toFixed(2)}`;
            const yExpr = `H*${(Number(logos[0].pos_y || 8) / 100).toFixed(2)}`;
            await ffmpegService.runFFmpeg([
              '-y',
              '-i', workingVideo,
              '-i', logoAbs,
              '-filter_complex', `[1:v]scale=iw*0.2:-1[lg];[0:v][lg]overlay=${xExpr}:${yExpr}`,
              '-c:a', 'copy',
              logoOut,
            ]);
            workingVideo = logoOut;
          }
        }
      }

      // 4. Optional burn subtitles
      if (burn_subtitles && tempSrtPath && fs.existsSync(tempSrtPath)) {
        const subOut = path.join(tempDir, `pro_sub_${exportJobId}.mp4`);
        tempFiles.push(subOut);
        await ffmpegService.burnSubtitles(workingVideo, tempSrtPath, subOut, 28, 'white');
        workingVideo = subOut;
      }

      await query('UPDATE video_export_jobs SET progress = 65 WHERE id = ?', [exportJobId]);
      sseManager.emitProgress(movie.id, { movieId: movie.id, stage: 'pro_export', jobId: exportJobId, progress: 65 });

      // 5. Final render (resolution, fps, codec, audio_bitrate)
      const scaleMap = {
        '720p': 'scale=-2:720',
        '1080p': 'scale=-2:1080',
        '2k': 'scale=-2:1440',
        '4k': 'scale=-2:2160',
      };
      const vCodec = codec === 'h265' ? 'libx265' : 'libx264';
      const outputFilename = generateUniqueFilename(`khmer_studio_${movie.id}_${resolution}`, '.mp4');
      const finalPath = path.join(exportsDir, outputFilename);

      await ffmpegService.runFFmpeg(
        [
          '-y',
          '-i', workingVideo,
          '-vf', scaleMap[resolution] || 'scale=-2:1080',
          '-r', String(fps || 30),
          '-c:v', vCodec,
          '-preset', 'medium',
          '-crf', '20',
          '-c:a', 'aac',
          '-b:a', audio_bitrate,
          finalPath,
        ],
        async (pct) => {
          const overall = 65 + Math.round(pct * 0.35);
          await query('UPDATE video_export_jobs SET progress = ? WHERE id = ?', [overall, exportJobId]);
          sseManager.emitProgress(movie.id, { movieId: movie.id, stage: 'pro_export', jobId: exportJobId, progress: overall });
        }
      );

      await query(
        "UPDATE video_export_jobs SET status = 'completed', progress = 100, output_filename = ?, srt_filename = ? WHERE id = ?",
        [outputFilename, srtFilename, exportJobId]
      );
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        stage: 'pro_export',
        jobId: exportJobId,
        progress: 100,
        status: 'completed',
        outputFilename,
        srtFilename,
      });
    } catch (err) {
      await query(
        "UPDATE video_export_jobs SET status = 'error', error_message = ? WHERE id = ?",
        [err.message, exportJobId]
      );
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        stage: 'pro_export',
        jobId: exportJobId,
        status: 'error',
        error: err.message,
      });
    } finally {
      tempFiles.forEach((f) => deleteFile(f));
    }
  }
}

module.exports = new ProExportService();
