const { GoogleCloudTTSProvider } = require('./GoogleCloudTTS');
const { ElevenLabsProvider } = require('./ElevenLabs');
const { query } = require('../../config/database');

class ProviderManager {
  constructor() {
    this.providers = {
      google_cloud_tts: new GoogleCloudTTSProvider(),
      elevenlabs: new ElevenLabsProvider(),
    };
  }

  /**
   * Return only TTS providers where supportsKhmer = true.
   * @returns {Array}
   */
  getKhmerCompatibleProviders() {
    return Object.values(this.providers).filter((p) => p.supportsKhmer === true);
  }

  /**
   * Get provider instance by name.
   * @param {string} name
   * @returns {object}
   */
  getProvider(name) {
    const provider = this.providers[name];
    if (!provider) {
      throw new Error(`Unknown TTS provider: ${name}`);
    }
    return provider;
  }

  /**
   * Synthesize Khmer text, enforcing Khmer support checks unless explicitly overridden.
   * @param {string} text
   * @param {string} [providerName='google_cloud_tts']
   * @param {string} [voiceId='km-KH-Standard-A']
   * @param {string} [emotion='normal']
   * @param {object} [options={}]
   * @returns {Promise<{buffer: Buffer, provider: string, warning: string|null}>}
   */
  async synthesizeKhmer(text, providerName = 'google_cloud_tts', voiceId = 'km-KH-Standard-A', emotion = 'normal', options = {}) {
    const provider = this.getProvider(providerName || 'google_cloud_tts');

    if (!provider.supportsKhmer && !options.allowUnsupportedKhmer) {
      throw new Error(
        provider.warningMessage ||
          `Provider "${provider.name}" does not natively support Khmer (km-KH). Use google_cloud_tts instead.`
      );
    }

    let buffer;
    if (typeof provider.synthesizeWithEmotion === 'function') {
      buffer = await provider.synthesizeWithEmotion(text, voiceId, emotion, options);
    } else {
      buffer = await provider.synthesize(text, voiceId, options);
    }

    return {
      buffer,
      provider: provider.name,
      warning: provider.supportsKhmer ? null : provider.warningMessage,
    };
  }

  /**
   * Return array of { name, supportsKhmer, khmerLocale, isConfigured, isEnabled, voices, warning }.
   * @returns {Promise<Array>}
   */
  async getProviderStatus() {
    let dbRows = [];
    try {
      dbRows = await query('SELECT provider_name, is_enabled, api_key_encrypted FROM provider_settings');
    } catch (_) {
      // DB might not be reachable in unit checks
    }
    const dbMap = new Map(dbRows.map((r) => [r.provider_name, r]));

    const statuses = [];
    for (const [name, provider] of Object.entries(this.providers)) {
      const dbRow = dbMap.get(name);
      const isConfigured = await provider.isConfigured();
      let voices = [];
      if (provider.supportsKhmer) {
        voices = await provider.listVoices();
      }
      statuses.push({
        name,
        supportsKhmer: provider.supportsKhmer,
        khmerLocale: provider.khmerLocale,
        isConfigured,
        isEnabled: dbRow ? Boolean(dbRow.is_enabled) : isConfigured,
        warning: provider.warningMessage || null,
        voices,
      });
    }

    return statuses;
  }
}

module.exports = new ProviderManager();
