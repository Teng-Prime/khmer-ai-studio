const fs = require('fs');
const path = require('path');
const ffmpegService = require('./ffmpegService');
const { ensureDir, getUploadPath, getFileSize, deleteFile } = require('../utils/fileUtils');
const { query } = require('../config/database');
const { decrypt } = require('../utils/encryption');

const WHISPER_MAX_BYTES = 24 * 1024 * 1024; // 24MB safety margin under 25MB limit

class STTService {
  constructor() {
    this.supportedLanguages = [
      'zh', 'en', 'ko', 'ja', 'th', 'vi', 'fr', 'es',
      'de', 'hi', 'ar', 'ru', 'pt', 'it', 'id', 'ms',
    ];
    this.apiUrl = 'https://api.openai.com/v1/audio/transcriptions';
  }

  /**
   * Resolve OpenAI API key from environment or encrypted provider_settings table.
   * @returns {Promise<string>}
   */
  async getApiKey() {
    if (process.env.OPENAI_API_KEY) {
      return process.env.OPENAI_API_KEY;
    }
    try {
      const rows = await query(
        "SELECT api_key_encrypted, is_enabled FROM provider_settings WHERE provider_name = 'openai_whisper' LIMIT 1"
      );
      if (rows[0]?.api_key_encrypted) {
        const decrypted = decrypt(rows[0].api_key_encrypted);
        if (decrypted) return decrypted;
      }
    } catch (_) {
      // fall through to error
    }
    throw new Error('OpenAI API key not configured. Set OPENAI_API_KEY or configure it in Settings.');
  }

  /**
   * Split audio into chunkDurationSec (default 600s = 10 min) chunks for Whisper API (25MB limit).
   * @param {string} audioPath
   * @param {number} [chunkDurationSec=600]
   * @returns {Promise<string[]>}
   */
  async chunkAudioFile(audioPath, chunkDurationSec = 600) {
    const fileSize = getFileSize(audioPath);
    if (fileSize > 0 && fileSize <= WHISPER_MAX_BYTES) {
      return [audioPath];
    }

    const tempDir = ensureDir(path.join(getUploadPath('temp'), `chunks_${Date.now()}`));
    const ext = path.extname(audioPath) || '.wav';
    const outputPattern = path.join(tempDir, `chunk_%03d${ext}`);

    const args = [
      '-y',
      '-i', audioPath,
      '-f', 'segment',
      '-segment_time', String(chunkDurationSec),
      '-c', 'copy',
      outputPattern,
    ];

    await ffmpegService.runFFmpeg(args);

    const files = fs
      .readdirSync(tempDir)
      .filter((f) => f.startsWith('chunk_'))
      .sort()
      .map((f) => path.join(tempDir, f));

    return files.length > 0 ? files : [audioPath];
  }

  /**
   * Call OpenAI Whisper API on a single audio file.
   * @param {string} filePath
   * @param {string} apiKey
   * @param {string} [language]
   * @returns {Promise<{language: string, segments: Array}>}
   */
  async transcribeChunk(filePath, apiKey, language = null) {
    const fileBuffer = fs.readFileSync(filePath);
    const blob = new Blob([fileBuffer], { type: 'audio/wav' });
    const formData = new FormData();
    formData.append('file', blob, path.basename(filePath));
    formData.append('model', 'whisper-1');
    formData.append('response_format', 'verbose_json');
    if (language && language !== 'auto' && this.supportedLanguages.includes(language)) {
      formData.append('language', language);
    }

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Whisper API error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    return {
      language: data.language || language || 'unknown',
      duration: data.duration || 0,
      segments: (data.segments || []).map((seg) => ({
        start: Number(seg.start) || 0,
        end: Number(seg.end) || 0,
        text: (seg.text || '').trim(),
      })).filter((s) => s.text.length > 0),
    };
  }

  /**
   * Transcribe an audio file (chunking if >25MB) and merge segments.
   * @param {string} audioFilePath
   * @param {function} [onProgress]
   * @param {string} [language]
   * @returns {Promise<{language: string, segments: Array<{start: number, end: number, text: string, speaker: string}>}>}
   */
  async transcribe(audioFilePath, onProgress = () => {}, language = null) {
    const apiKey = await this.getApiKey();
    const chunks = await this.chunkAudioFile(audioFilePath, 600);
    const createdTempChunks = chunks.length > 1 || chunks[0] !== audioFilePath;

    let detectedLanguage = language && language !== 'auto' ? language : null;
    const allSegments = [];
    let timeOffset = 0;

    try {
      for (let i = 0; i < chunks.length; i++) {
        const chunkPath = chunks[i];
        const result = await this.transcribeChunk(chunkPath, apiKey, detectedLanguage);

        if (!detectedLanguage && result.language) {
          detectedLanguage = result.language;
        }

        for (const seg of result.segments) {
          allSegments.push({
            start: Number((seg.start + timeOffset).toFixed(3)),
            end: Number((seg.end + timeOffset).toFixed(3)),
            text: seg.text,
          });
        }

        timeOffset += result.duration > 0 ? result.duration : 600;
        const percent = Math.round(((i + 1) / chunks.length) * 100);
        onProgress(percent);
      }
    } finally {
      if (createdTempChunks) {
        chunks.forEach((c) => {
          if (c !== audioFilePath) deleteFile(c);
        });
      }
    }

    const withSpeakers = await this.detectSpeakers(allSegments);
    return {
      language: detectedLanguage || 'unknown',
      segments: withSpeakers,
    };
  }

  /**
   * Heuristic speaker diarization fallback: group by pause gaps > 1.5s as potential speaker changes.
   * @param {Array<{start: number, end: number, text: string}>} segments
   * @returns {Promise<Array<{start: number, end: number, text: string, speaker: string}>>}
   */
  async detectSpeakers(segments = []) {
    if (!Array.isArray(segments) || segments.length === 0) return [];

    let currentSpeakerIndex = 1;
    let lastEnd = segments[0].end;
    const maxFallbackSpeakers = 4;

    return segments.map((seg, idx) => {
      if (idx > 0) {
        const gap = Number(seg.start) - Number(lastEnd);
        if (gap > 1.5) {
          currentSpeakerIndex = (currentSpeakerIndex % maxFallbackSpeakers) + 1;
        }
      }
      lastEnd = seg.end;
      return {
        ...seg,
        speaker: seg.speaker || `speaker_${currentSpeakerIndex}`,
      };
    });
  }
}

module.exports = new STTService();
