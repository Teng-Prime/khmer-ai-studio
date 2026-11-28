const fs = require('fs');
const path = require('path');
const ffmpegService = require('./ffmpegService');
const { ensureDir, getUploadPath, deleteFile } = require('../utils/fileUtils');

class AudioMixService {
  /**
   * Synchronize Khmer TTS clips at their exact start_time using FFmpeg adelay/amix,
   * then duck original video audio and produce both khmer_only.mp3 and mixed_audio.aac.
   *
   * @param {number} movieId
   * @param {Array<{id: number, start_time: number, end_time: number, audio_filename: string}>} dialoguesWithAudio
   * @param {string} originalVideoPath
   * @param {string} outputAudioPath
   * @param {object} [options={}]
   * @returns {Promise<{khmerOnlyPath: string, mixedAudioPath: string}>}
   */
  async synchronizeAndMix(movieId, dialoguesWithAudio, originalVideoPath, outputAudioPath, options = {}) {
    const ttsDir = getUploadPath('tts');
    const audioDir = getUploadPath('audio');
    const tempDir = getUploadPath('temp');
    ensureDir(path.dirname(outputAudioPath));

    const khmerOnlyPath = options.khmerOnlyPath || path.join(audioDir, `movie_${movieId}_khmer_only.mp3`);
    const originalVolume = options.originalVolume !== undefined ? Number(options.originalVolume) : 0.15;
    const dubbedVolume = options.dubbedVolume !== undefined ? Number(options.dubbedVolume) : 1.0;

    // Filter to clips that actually exist on disk
    const validClips = (dialoguesWithAudio || [])
      .filter((d) => d.audio_filename && fs.existsSync(path.join(ttsDir, d.audio_filename)))
      .sort((a, b) => Number(a.start_time) - Number(b.start_time));

    if (validClips.length === 0) {
      throw new Error('No generated Khmer TTS audio files found to mix');
    }

    // Build Khmer-only synchronized track (batching if > 30 clips to keep filter_complex manageable)
    const batchSize = 30;
    const intermediateTracks = [];

    try {
      for (let i = 0; i < validClips.length; i += batchSize) {
        const batch = validClips.slice(i, i + batchSize);
        const batchOut = validClips.length <= batchSize
          ? khmerOnlyPath
          : path.join(tempDir, `khmer_batch_${movieId}_${i}.mp3`);

        const args = ['-y'];
        const filterParts = [];
        const mixLabels = [];

        batch.forEach((clip, idx) => {
          const clipPath = path.join(ttsDir, clip.audio_filename);
          args.push('-i', clipPath);
          const delayMs = Math.max(0, Math.round(Number(clip.start_time) * 1000));
          const label = `d${idx}`;
          filterParts.push(`[${idx}:a]adelay=${delayMs}|${delayMs},volume=${dubbedVolume}[${label}]`);
          mixLabels.push(`[${label}]`);
        });

        filterParts.push(
          `${mixLabels.join('')}amix=inputs=${batch.length}:duration=longest:dropout_transition=0:normalize=0[aout]`
        );

        args.push(
          '-filter_complex', filterParts.join(';'),
          '-map', '[aout]',
          '-c:a', 'libmp3lame',
          '-b:a', '192k',
          batchOut
        );

        await ffmpegService.runFFmpeg(args);
        if (batchOut !== khmerOnlyPath) {
          intermediateTracks.push(batchOut);
        }
      }

      if (intermediateTracks.length > 0) {
        const mergeArgs = ['-y'];
        const labels = [];
        intermediateTracks.forEach((t, idx) => {
          mergeArgs.push('-i', t);
          labels.push(`[${idx}:a]`);
        });
        mergeArgs.push(
          '-filter_complex',
          `${labels.join('')}amix=inputs=${intermediateTracks.length}:duration=longest:dropout_transition=0:normalize=0[aout]`,
          '-map', '[aout]',
          '-c:a', 'libmp3lame',
          '-b:a', '192k',
          khmerOnlyPath
        );
        await ffmpegService.runFFmpeg(mergeArgs);
      }

      // Mix Khmer-only track with ducked original video audio (if video has audio)
      let hasOriginalAudio = true;
      try {
        const info = await ffmpegService.getVideoInfo(originalVideoPath);
        hasOriginalAudio = info.hasAudio;
      } catch (_) {
        hasOriginalAudio = fs.existsSync(originalVideoPath);
      }

      if (hasOriginalAudio && fs.existsSync(originalVideoPath)) {
        const mixArgs = [
          '-y',
          '-i', khmerOnlyPath,
          '-i', originalVideoPath,
          '-filter_complex',
          `[0:a]volume=1.0[dub];[1:a]volume=${originalVolume}[orig];[dub][orig]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0[aout]`,
          '-map', '[aout]',
          '-c:a', 'aac',
          '-b:a', '192k',
          outputAudioPath,
        ];
        await ffmpegService.runFFmpeg(mixArgs);
      } else {
        // Convert khmer_only.mp3 directly to AAC
        await ffmpegService.runFFmpeg([
          '-y',
          '-i', khmerOnlyPath,
          '-c:a', 'aac',
          '-b:a', '192k',
          outputAudioPath,
        ]);
      }

      return {
        khmerOnlyPath,
        mixedAudioPath: outputAudioPath,
      };
    } finally {
      intermediateTracks.forEach((f) => deleteFile(f));
    }
  }
}

module.exports = new AudioMixService();
