const { query } = require('../config/database');
const { encrypt, decrypt, maskKey } = require('../utils/encryption');
const sourceManager = require('../providers/sources/SourceManager');

const ENV_KEY_MAP = {
  tmdb: 'TMDB_API_KEY',
  watchmode: 'WATCHMODE_API_KEY',
};

/**
 * GET /api/sources
 * List all movie sources with masked credentials and permission flags.
 */
async function getSources(req, res, next) {
  try {
    const rows = await query(
      `SELECT ms.*,
              mss.auth_type, mss.rate_limit_rpm, mss.api_key_encrypted, mss.last_tested_at, mss.test_status,
              msp.license_type, msp.attribution_required, msp.terms_url
       FROM movie_sources ms
       LEFT JOIN movie_source_settings mss ON mss.source_id = ms.id
       LEFT JOIN movie_source_permissions msp ON msp.source_id = ms.id
       ORDER BY ms.id ASC`
    );

    const data = rows.map((row) => {
      let maskedKey = '';
      let hasApiKey = false;
      if (row.api_key_encrypted) {
        const plain = decrypt(row.api_key_encrypted);
        if (plain) {
          maskedKey = maskKey(plain);
          hasApiKey = true;
        }
      } else if (ENV_KEY_MAP[row.name] && process.env[ENV_KEY_MAP[row.name]]) {
        maskedKey = maskKey(process.env[ENV_KEY_MAP[row.name]]);
        hasApiKey = true;
      }

      return {
        id: row.id,
        name: row.name,
        display_name: row.display_name,
        base_url: row.base_url,
        source_type: row.source_type,
        permits_import: Boolean(row.permits_import),
        is_enabled: Boolean(row.is_enabled),
        description: row.description,
        auth_type: row.auth_type || 'none',
        rate_limit_rpm: row.rate_limit_rpm || 60,
        has_api_key: hasApiKey,
        masked_api_key: maskedKey,
        last_tested_at: row.last_tested_at,
        test_status: row.test_status || 'untested',
        license_type: row.license_type,
        attribution_required: Boolean(row.attribution_required),
        terms_url: row.terms_url,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/sources
 * Add a new custom movie source.
 */
async function createSource(req, res, next) {
  try {
    const {
      name,
      display_name,
      base_url,
      source_type = 'custom',
      permits_import = false,
      is_enabled = true,
      description = '',
      auth_type = 'none',
      api_key,
    } = req.body;

    const resolvedDisplayName = (display_name || name || '').trim();
    if (!name || !resolvedDisplayName || !base_url) {
      return res.status(400).json({ success: false, message: 'name and base_url are required' });
    }

    const slug = name.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const result = await query(
      `INSERT INTO movie_sources (name, display_name, base_url, source_type, permits_import, is_enabled, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [slug, resolvedDisplayName, base_url.trim(), source_type, Boolean(permits_import), Boolean(is_enabled), description]
    );
    const sourceId = result.insertId;

    const encryptedKey = api_key ? encrypt(api_key.trim()) : null;
    await query(
      `INSERT INTO movie_source_settings (source_id, api_key_encrypted, auth_type, config)
       VALUES (?, ?, ?, JSON_OBJECT())`,
      [sourceId, encryptedKey, auth_type]
    );

    await query(
      `INSERT INTO movie_source_permissions (source_id, permits_import, permits_scrape, license_type, attribution_required, terms_url, notes)
       VALUES (?, ?, TRUE, ?, TRUE, ?, ?)`,
      [sourceId, Boolean(permits_import), permits_import ? 'Authorized Custom Source' : 'Metadata Only', base_url.trim(), description]
    );

    const rows = await query('SELECT * FROM movie_sources WHERE id = ? LIMIT 1', [sourceId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/sources/:id
 */
async function updateSource(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await query('SELECT * FROM movie_sources WHERE id = ? LIMIT 1', [id]);
    if (!existing[0]) {
      return res.status(404).json({ success: false, message: 'Source not found' });
    }

    const { display_name, base_url, is_enabled, permits_import, description, auth_type } = req.body;
    const apiKey = req.body.apiKey ?? req.body.api_key;

    const updates = [];
    const params = [];
    if (display_name !== undefined) { updates.push('display_name = ?'); params.push(display_name); }
    if (base_url !== undefined) { updates.push('base_url = ?'); params.push(base_url); }
    if (is_enabled !== undefined) { updates.push('is_enabled = ?'); params.push(Boolean(is_enabled)); }
    if (permits_import !== undefined) { updates.push('permits_import = ?'); params.push(Boolean(permits_import)); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE movie_sources SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    if (apiKey !== undefined && apiKey !== '') {
      await query(
        'UPDATE movie_source_settings SET api_key_encrypted = ?, auth_type = ? WHERE source_id = ?',
        [encrypt(apiKey.trim()), auth_type || 'api_key', id]
      );
    }

    const updated = await query('SELECT * FROM movie_sources WHERE id = ? LIMIT 1', [id]);
    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/sources/:id
 */
async function deleteSource(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM movie_sources WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Source not found' });
    }
    await query('DELETE FROM movie_sources WHERE id = ?', [id]);
    res.json({ success: true, message: 'Source deleted' });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/sources/:id/toggle
 */
async function toggleSource(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT id, is_enabled FROM movie_sources WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Source not found' });
    }
    const nextState = req.body.is_enabled !== undefined ? Boolean(req.body.is_enabled) : !Boolean(rows[0].is_enabled);
    await query('UPDATE movie_sources SET is_enabled = ? WHERE id = ?', [nextState, id]);
    res.json({ success: true, id, is_enabled: nextState });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/sources/:id/test
 */
async function testSource(req, res) {
  const id = Number(req.params.id);
  try {
    const rows = await query('SELECT * FROM movie_sources WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Source not found' });
    }
    const src = rows[0];
    const connector = sourceManager.getConnector(src.name);

    let result;
    if (connector) {
      result = await connector.testConnection();
    } else {
      const ping = await fetch(src.base_url, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
      result = { ok: ping.ok, message: `HTTP ${ping.status} from ${src.base_url}` };
    }

    await query(
      "UPDATE movie_source_settings SET last_tested_at = NOW(), test_status = ? WHERE source_id = ?",
      [result.ok ? 'ok' : 'error', id]
    );

    res.json({ success: true, data: result });
  } catch (err) {
    await query(
      "UPDATE movie_source_settings SET last_tested_at = NOW(), test_status = 'error' WHERE source_id = ?",
      [id]
    ).catch(() => {});
    res.status(400).json({ success: false, message: err.message });
  }
}

module.exports = {
  getSources,
  createSource,
  updateSource,
  deleteSource,
  toggleSource,
  testSource,
};
