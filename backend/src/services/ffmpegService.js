const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { ensureDir } = require('../utils/fileUtils');

/**
 * Parse FFmpeg timestamp string "HH:MM:SS.ms" into seconds.
 * @param {string} timeStr
 * @returns {number}
 */
function parseTimeToSeconds(timeStr) {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  if (parts.length !== 3) return 0;
  const hours = parseFloat(parts[0]) || 0;
  const minutes = parseFloat(parts[1]) || 0;
  const seconds = parseFloat(parts[2]) || 0;
  return hours * 3600 + minutes * 60 + seconds;
}

class FFmpegService {
  /**
   * Execute an ffmpeg command and track progress via stderr Duration / time=.
   * @param {string[]} args
   * @param {function} [onProgress]
   * @returns {Promise<void>}
   */
  runFFmpeg(args, onProgress = () => {}) {
    return new Promise((resolve, reject) => {
      const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let totalDuration = 0;
      let stderrOutput = '';

      proc.stderr.on('data', (chunk) => {
        const text = chunk.toString();
        stderrOutput += text;

        const durationMatch = text.match(/Duration:\s*(\d{2}:\d{2}:\d{2}\.\d+)/);
        if (durationMatch && totalDuration === 0) {
          totalDuration = parseTimeToSeconds(durationMatch[1]);
        }

        const timeMatch = text.match(/time=(\d{2}:\d{2}:\d{2}\.\d+)/);
        if (timeMatch && totalDuration > 0) {
          const current = parseTimeToSeconds(timeMatch[1]);
          const percent = Math.min(100, Math.max(0, Math.round((current / totalDuration) * 100)));
          try {
            onProgress(percent);
          } catch (_) {
            // ignore callback errors
          }
        }
      });

      proc.on('error', (err) => {
        reject(new Error(`Failed to spawn ffmpeg: ${err.message}. Ensure FFmpeg is installed and on PATH.`));
      });

      proc.on('close', (code) => {
        if (code === 0) {
          onProgress(100);
          resolve();
        } else {
          const tail = stderrOutput.slice(-600);
          reject(new Error(`ffmpeg exited with code ${code}: ${tail}`));
        }
      });
    });
  }

  /**
   * Extract audio as WAV 16kHz mono for speech recognition.
   * @param {string} inputPath
   * @param {string} outputPath
   * @param {function} [onProgress]
   * @returns {Promise<string>}
   */
  async extractAudio(inputPath, outputPath, onProgress = () => {}) {
    ensureDir(path.dirname(outputPath));
    const args = [
      '-y',
      '-i', inputPath,
      '-vn',
      '-acodec', 'pcm_s16le',
      '-ar', '16000',
      '-ac', '1',
      outputPath,
    ];
    await this.runFFmpeg(args, onProgress);
    return outputPath;
  }

  /**
   * Probe video file metadata using ffprobe.
   * @param {string} videoPath
   * @returns {Promise<{duration: number, resolution: string, width: number, height: number, fps: number, hasAudio: boolean, format: string}>}
   */
  async getVideoInfo(videoPath) {
    return new Promise((resolve, reject) => {
      const args = [
        '-v', 'quiet',
        '-print_format', 'json',
        '-show_streams',
        '-show_format',
        videoPath,
      ];

      const proc = spawn('ffprobe', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (chunk) => {
        stdout += chunk.toString();
      });

      proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });

      proc.on('error', (err) => {
        reject(new Error(`Failed to spawn ffprobe: ${err.message}`));
      });

      proc.on('close', (code) => {
        if (code !== 0) {
          return reject(new Error(`ffprobe exited with code ${code}: ${stderr}`));
        }
        try {
          const info = JSON.parse(stdout);
          const streams = info.streams || [];
          const videoStream = streams.find((s) => s.codec_type === 'video');
          const audioStream = streams.find((s) => s.codec_type === 'audio');
          const formatInfo = info.format || {};

          let fps = 0;
          if (videoStream && videoStream.r_frame_rate) {
            const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
            fps = den ? Number((num / den).toFixed(2)) : Number(num) || 0;
          }

          const width = videoStream?.width || 0;
          const height = videoStream?.height || 0;

          resolve({
            duration: parseFloat(formatInfo.duration || videoStream?.duration || 0),
            resolution: width && height ? `${width}x${height}` : 'unknown',
            width,
            height,
            fps,
            hasAudio: Boolean(audioStream),
            format: formatInfo.format_name || path.extname(videoPath).replace('.', ''),
          });
        } catch (err) {
          reject(new Error(`Failed to parse ffprobe output: ${err.message}`));
        }
      });
    });
  }

  /**
   * Extract original audio as AAC with reduced volume (-af "volume=0.1") for background mixing.
   * @param {string} inputPath
   * @param {string} outputPath
   * @returns {Promise<string>}
   */
  async extractAudioForMixing(inputPath, outputPath) {
    ensureDir(path.dirname(outputPath));
    const args = [
      '-y',
      '-i', inputPath,
      '-vn',
      '-af', 'volume=0.1',
      '-c:a', 'aac',
      '-b:a', '192k',
      outputPath,
    ];
    await this.runFFmpeg(args);
    return outputPath;
  }

  /**
   * Mix dubbed Khmer audio with video and reduced original audio.
   * @param {string} videoPath
   * @param {string} dubbedAudioPath
   * @param {string} originalAudioPath
   * @param {string} outputPath
   * @param {function} [onProgress]
   * @returns {Promise<string>}
   */
  async mixAudioWithVideo(videoPath, dubbedAudioPath, originalAudioPath, outputPath, onProgress = () => {}) {
    ensureDir(path.dirname(outputPath));
    const args = [
      '-y',
      '-i', videoPath,
      '-i', dubbedAudioPath,
      '-i', originalAudioPath,
      '-filter_complex',
      '[1:a]volume=1.0[dubbed];[2:a]volume=0.15[orig];[dubbed][orig]amix=inputs=2:duration=first[aout]',
      '-map', '0:v',
      '-map', '[aout]',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      outputPath,
    ];
    await this.runFFmpeg(args, onProgress);
    return outputPath;
  }

  /**
   * Burn SRT subtitles into video using subtitles filter (Noto Sans Khmer if available).
   * @param {string} videoPath
   * @param {string} srtPath
   * @param {string} outputPath
   * @param {number} [fontSize=28]
   * @param {string} [fontColor='white']
   * @returns {Promise<string>}
   */
  async burnSubtitles(videoPath, srtPath, outputPath, fontSize = 28, fontColor = 'white') {
    ensureDir(path.dirname(outputPath));
    // Escape colons and backslashes for ffmpeg subtitles filter
    const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
    const primaryColour = fontColor.toLowerCase() === 'yellow' ? '&H0000FFFF' : '&H00FFFFFF';
    const forceStyle = `FontName=Noto Sans Khmer,FontSize=${fontSize},PrimaryColour=${primaryColour},OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1`;

    const args = [
      '-y',
      '-i', videoPath,
      '-vf', `subtitles='${escapedSrt}':force_style='${forceStyle}'`,
      '-c:a', 'copy',
      outputPath,
    ];
    await this.runFFmpeg(args);
    return outputPath;
  }

  /**
   * Convert video resolution ('720p' | '1080p' | '4k' | 'original').
   * @param {string} inputPath
   * @param {string} outputPath
   * @param {string} resolution
   * @param {function} [onProgress]
   * @returns {Promise<string>}
   */
  async convertResolution(inputPath, outputPath, resolution = 'original', onProgress = () => {}) {
    ensureDir(path.dirname(outputPath));

    if (!resolution || resolution === 'original') {
      if (path.resolve(inputPath) !== path.resolve(outputPath)) {
        fs.copyFileSync(inputPath, outputPath);
      }
      onProgress(100);
      return outputPath;
    }

    const scaleMap = {
      '720p': 'scale=-2:720',
      '1080p': 'scale=-2:1080',
      '4k': 'scale=-2:2160',
    };
    const scaleFilter = scaleMap[resolution.toLowerCase()];
    if (!scaleFilter) {
      throw new Error(`Unsupported resolution: ${resolution}`);
    }

    const args = [
      '-y',
      '-i', inputPath,
      '-vf', scaleFilter,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '20',
      '-c:a', 'copy',
      outputPath,
    ];
    await this.runFFmpeg(args, onProgress);
    return outputPath;
  }
}

module.exports = new FFmpegService();
