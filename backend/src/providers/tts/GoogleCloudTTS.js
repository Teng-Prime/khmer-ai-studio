const fs = require('fs');
const path = require('path');
const { BaseProvider } = require('./BaseProvider');
const { ensureDir, getUploadPath } = require('../../utils/fileUtils');
const { query } = require('../../config/database');
const { decrypt } = require('../../utils/encryption');

const EMOTION_PROFILES = {
  normal: { rate: 1.0, pitch: 0.0, ssml: false },
  happy: { rate: 1.1, pitch: 2.0, ssml: false },
  sad: { rate: 0.85, pitch: -2.0, ssml: false },
  angry: { rate: 1.15, pitch: 1.0, ssml: false },
  whispering: { rate: 0.9, pitch: -1.0, ssml: true },
  excited: { rate: 1.2, pitch: 3.0, ssml: false },
  dramatic: { rate: 0.8, pitch: -3.0, ssml: false },
  crying: { rate: 0.8, pitch: -4.0, ssml: false },
  romantic: { rate: 0.9, pitch: 1.0, ssml: false },
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

class GoogleCloudTTSProvider extends BaseProvider {
  constructor() {
    super('google_cloud_tts');
    this.supportsKhmer = true; // Google Cloud TTS natively supports km-KH
    this.khmerLocale = 'km-KH';
    this.baseURL = 'https://texttospeech.googleapis.com/v1';

    this.khmerVoices = [
      { id: 'km-KH-Standard-A', name: 'ស្រីសំឡេងទន់ភ្លន់', gender: 'female', style: 'female_soft', locale: 'km-KH' },
      { id: 'km-KH-Standard-B', name: 'ប្រុសសំឡេងធំ', gender: 'male', style: 'male_deep', locale: 'km-KH' },
    ];
  }

  /**
   * Resolve Google Cloud TTS API key from env or encrypted provider_settings.
   * @returns {Promise<string>}
   */
  async getApiKey() {
    if (process.env.GOOGLE_CLOUD_TTS_KEY) {
      return process.env.GOOGLE_CLOUD_TTS_KEY;
    }
    try {
      const rows = await query(
        "SELECT api_key_encrypted FROM provider_settings WHERE provider_name = 'google_cloud_tts' LIMIT 1"
      );
      if (rows[0]?.api_key_encrypted) {
        const decrypted = decrypt(rows[0].api_key_encrypted);
        if (decrypted) return decrypted;
      }
    } catch (_) {
      // fall through
    }
    throw new Error('Google Cloud TTS API key not configured. Add GOOGLE_CLOUD_TTS_KEY to .env or Settings.');
  }

  /**
   * Check if an API key is configured.
   * @returns {Promise<boolean>}
   */
  async isConfigured() {
    try {
      await this.getApiKey();
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Synthesize Khmer text to MP3 Buffer via Google Cloud TTS.
   * @param {string} text
   * @param {string} [voiceId='km-KH-Standard-A']
   * @param {object} [options={}]
   * @returns {Promise<Buffer>}
   */
  async synthesize(text, voiceId = 'km-KH-Standard-A', options = {}) {
    const apiKey = await this.getApiKey();
    const selectedVoice = voiceId || 'km-KH-Standard-A';
    const speakingRate = Number(options.speakingRate ?? options.speed ?? 1.0);
    const pitch = Number(options.pitch ?? 0.0);

    const input = options.ssml
      ? { ssml: options.ssml }
      : { text };

    const body = {
      input,
      voice: {
        languageCode: this.khmerLocale,
        name: selectedVoice,
      },
      audioConfig: {
        audioEncoding: 'MP3',
        speakingRate: Math.min(4.0, Math.max(0.25, speakingRate)),
        pitch: Math.min(20.0, Math.max(-20.0, pitch)),
      },
    };

    const response = await fetch(
      `${this.baseURL}/text:synthesize?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Google Cloud TTS error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    if (!data.audioContent) {
      throw new Error('Google Cloud TTS returned empty audioContent');
    }

    return Buffer.from(data.audioContent, 'base64');
  }

  /**
   * Synthesize Khmer text with emotion presets (speakingRate, pitch, SSML).
   * @param {string} text
   * @param {string} [voiceId='km-KH-Standard-A']
   * @param {string} [emotion='normal']
   * @param {object} [options={}]
   * @returns {Promise<Buffer>}
   */
  async synthesizeWithEmotion(text, voiceId = 'km-KH-Standard-A', emotion = 'normal', options = {}) {
    const profile = EMOTION_PROFILES[emotion] || EMOTION_PROFILES.normal;
    const speakingRate = options.speed !== undefined ? Number(options.speed) : profile.rate;
    const pitch = options.pitch !== undefined ? Number(options.pitch) : profile.pitch;

    const synthOptions = {
      ...options,
      speakingRate,
      pitch,
    };

    if (profile.ssml && emotion === 'whispering') {
      synthOptions.ssml = `<speak><prosody volume="soft" rate="${Math.round(speakingRate * 100)}%">${escapeXml(text)}</prosody></speak>`;
    }

    return this.synthesize(text, voiceId, synthOptions);
  }

  /**
   * Save MP3 audio buffer to uploads/tts/<filename>.
   * @param {Buffer} audioBuffer
   * @param {string} filename
   * @param {string} [outputDir]
   * @returns {Promise<string>}
   */
  async saveAudioFile(audioBuffer, filename, outputDir = null) {
    const targetDir = outputDir ? ensureDir(outputDir) : getUploadPath('tts');
    const fullPath = path.join(targetDir, filename);
    await fs.promises.writeFile(fullPath, audioBuffer);
    return fullPath;
  }

  async listVoices() {
    return this.khmerVoices;
  }

  async testConnection() {
    const sampleText = 'សួស្តី! ខ្ញុំជា AI ខ្មែរ';
    const buffer = await this.synthesize(sampleText, 'km-KH-Standard-A');
    return {
      success: true,
      provider: this.name,
      supportsKhmer: this.supportsKhmer,
      bytesGenerated: buffer.length,
      sampleText,
    };
  }
}

module.exports = { GoogleCloudTTSProvider, EMOTION_PROFILES };
