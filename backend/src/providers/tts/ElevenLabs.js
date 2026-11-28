const { BaseProvider } = require('./BaseProvider');
const { query } = require('../../config/database');
const { decrypt } = require('../../utils/encryption');

class ElevenLabsProvider extends BaseProvider {
  constructor() {
    super('elevenlabs');
    this.supportsKhmer = false; // ElevenLabs does NOT natively support Khmer
    this.khmerLocale = null;
    this.baseURL = 'https://api.elevenlabs.io/v1';
    this.warningMessage =
      'ElevenLabs does not natively support Khmer language. Voice output may not pronounce Khmer correctly.';
  }

  async getApiKey() {
    if (process.env.ELEVENLABS_API_KEY) {
      return process.env.ELEVENLABS_API_KEY;
    }
    try {
      const rows = await query(
        "SELECT api_key_encrypted FROM provider_settings WHERE provider_name = 'elevenlabs' LIMIT 1"
      );
      if (rows[0]?.api_key_encrypted) {
        const decrypted = decrypt(rows[0].api_key_encrypted);
        if (decrypted) return decrypted;
      }
    } catch (_) {
      // fall through
    }
    throw new Error('ElevenLabs API key not configured');
  }

  async isConfigured() {
    try {
      await this.getApiKey();
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Synthesize speech via ElevenLabs API (warns that Khmer is not natively supported).
   * @param {string} text
   * @param {string} [voiceId='21m00Tcm4TlvDq8ikWAM']
   * @param {object} [options={}]
   * @returns {Promise<Buffer>}
   */
  async synthesize(text, voiceId = '21m00Tcm4TlvDq8ikWAM', options = {}) {
    const apiKey = await this.getApiKey();
    console.warn('[ElevenLabs] Warning:', this.warningMessage);

    const targetVoice = voiceId || '21m00Tcm4TlvDq8ikWAM';
    const response = await fetch(`${this.baseURL}/text-to-speech/${encodeURIComponent(targetVoice)}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: options.modelId || 'eleven_multilingual_v2',
        voice_settings: {
          stability: options.stability ?? 0.5,
          similarity_boost: options.similarityBoost ?? 0.75,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`ElevenLabs API error (${response.status}): ${errText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async listVoices() {
    const apiKey = await this.getApiKey();
    const response = await fetch(`${this.baseURL}/voices`, {
      headers: { 'xi-api-key': apiKey },
    });
    if (!response.ok) {
      throw new Error(`ElevenLabs listVoices error (${response.status})`);
    }
    const data = await response.json();
    return (data.voices || []).map((v) => ({
      id: v.voice_id,
      name: v.name,
      gender: v.labels?.gender || 'unknown',
      style: v.labels?.description || 'multilingual',
      supportsKhmer: false,
    }));
  }

  async testConnection() {
    const voices = await this.listVoices();
    return {
      success: true,
      provider: this.name,
      supportsKhmer: this.supportsKhmer,
      warning: this.warningMessage,
      voiceCount: voices.length,
    };
  }
}

module.exports = { ElevenLabsProvider };
