const { query } = require('../config/database');
const { encrypt, decrypt, maskKey } = require('../utils/encryption');
const providerManager = require('../providers/tts/ProviderManager');

const ENV_KEY_MAP = {
  google_cloud_tts: 'GOOGLE_CLOUD_TTS_KEY',
  elevenlabs: 'ELEVENLABS_API_KEY',
  openai_whisper: 'OPENAI_API_KEY',
  gemini: 'GEMINI_API_KEY',
};

/**
 * GET /api/settings/providers
 * List all AI providers without exposing full API keys.
 */
async function getProviderSettings(req, res, next) {
  try {
    const rows = await query(
      'SELECT id, provider_name, api_key_encrypted, is_enabled, supports_khmer, config, updated_at FROM provider_settings ORDER BY id ASC'
    );

    const data = rows.map((row) => {
      let maskedKey = '';
      let hasKey = false;
      if (row.api_key_encrypted) {
        const plain = decrypt(row.api_key_encrypted);
        if (plain) {
          maskedKey = maskKey(plain);
          hasKey = true;
        }
      } else {
        const envVar = ENV_KEY_MAP[row.provider_name];
        if (envVar && process.env[envVar]) {
          maskedKey = maskKey(process.env[envVar]);
          hasKey = true;
        }
      }

      return {
        id: row.id,
        provider_name: row.provider_name,
        is_enabled: Boolean(row.is_enabled),
        supports_khmer: Boolean(row.supports_khmer),
        has_api_key: hasKey,
        masked_api_key: maskedKey,
        config: row.config,
        updated_at: row.updated_at,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/settings/providers/:providerName
 * Save or update an encrypted API key and optional config.
 */
async function updateProviderSettings(req, res, next) {
  try {
    const { providerName } = req.params;
    const apiKey = req.body.apiKey ?? req.body.api_key;
    const { is_enabled, config } = req.body;

    const existing = await query(
      'SELECT * FROM provider_settings WHERE provider_name = ? LIMIT 1',
      [providerName]
    );
    if (!existing[0]) {
      return res.status(404).json({ success: false, message: `Unknown provider: ${providerName}` });
    }

    const updates = [];
    const params = [];

    if (apiKey !== undefined && apiKey !== '') {
      updates.push('api_key_encrypted = ?');
      params.push(encrypt(apiKey.trim()));
      if (is_enabled === undefined) {
        updates.push('is_enabled = TRUE');
      }
    }
    if (is_enabled !== undefined) {
      updates.push('is_enabled = ?');
      params.push(Boolean(is_enabled));
    }
    if (config !== undefined) {
      updates.push('config = ?');
      params.push(JSON.stringify(config));
    }

    if (updates.length > 0) {
      params.push(providerName);
      await query(
        `UPDATE provider_settings SET ${updates.join(', ')} WHERE provider_name = ?`,
        params
      );
    }

    res.json({
      success: true,
      message: `បានរក្សាទុកការកំណត់សម្រាប់ ${providerName}`,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/settings/providers/:providerName/toggle
 * Enable or disable a provider.
 */
async function toggleProvider(req, res, next) {
  try {
    const { providerName } = req.params;
    const { is_enabled } = req.body;

    const rows = await query(
      'SELECT is_enabled FROM provider_settings WHERE provider_name = ? LIMIT 1',
      [providerName]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: `Unknown provider: ${providerName}` });
    }

    const nextState = is_enabled !== undefined ? Boolean(is_enabled) : !Boolean(rows[0].is_enabled);
    await query('UPDATE provider_settings SET is_enabled = ? WHERE provider_name = ?', [
      nextState,
      providerName,
    ]);

    res.json({
      success: true,
      provider_name: providerName,
      is_enabled: nextState,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/settings/providers/:providerName/test
 * Test connectivity for any configured provider.
 */
async function testProvider(req, res) {
  const { providerName } = req.params;
  try {
    if (providerName === 'google_cloud_tts' || providerName === 'elevenlabs') {
      const provider = providerManager.getProvider(providerName);
      const result = await provider.testConnection();
      return res.json({ success: true, data: result });
    }

    if (providerName === 'gemini') {
      const translationService = require('../services/translationService');
      const sample = await translationService.translateSingle('Hello, welcome to AI Khmer Movie Studio!', 'natural');
      return res.json({
        success: true,
        data: { provider: 'gemini', supportsKhmer: true, sampleTranslation: sample },
      });
    }

    if (providerName === 'openai_whisper') {
      const sttService = require('../services/sttService');
      const apiKey = await sttService.getApiKey();
      const resp = await fetch('https://api.openai.com/v1/models/whisper-1', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!resp.ok) {
        throw new Error(`OpenAI API returned ${resp.status}`);
      }
      return res.json({
        success: true,
        data: { provider: 'openai_whisper', supportsKhmer: true, status: 'connected' },
      });
    }

    return res.status(404).json({ success: false, message: `Unknown provider: ${providerName}` });
  } catch (err) {
    return res.status(400).json({
      success: false,
      provider: providerName,
      message: err.message,
    });
  }
}

module.exports = {
  getProviderSettings,
  updateProviderSettings,
  toggleProvider,
  testProvider,
};
