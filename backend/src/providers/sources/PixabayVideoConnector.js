const { BaseSourceConnector } = require('./BaseSourceConnector');
const { query } = require('../../config/database');
const { decrypt } = require('../../utils/encryption');

class PixabayVideoConnector extends BaseSourceConnector {
  constructor() {
    super('pixabay', {
      displayName: 'Pixabay Videos (Free Commercial)',
      baseUrl: 'https://pixabay.com/api/videos/',
      sourceType: 'licensed_api',
      permitsImport: true,
    });
  }

  async getApiKey() {
    try {
      const rows = await query(
        `SELECT mss.api_key_encrypted
         FROM movie_source_settings mss
         JOIN movie_sources ms ON ms.id = mss.source_id
         WHERE ms.name = 'pixabay' LIMIT 1`
      );
      if (rows[0]?.api_key_encrypted) {
        return decrypt(rows[0].api_key_encrypted);
      }
    } catch (_) {}
    return process.env.PIXABAY_API_KEY || null;
  }

  async search(queryText = '', filters = {}) {
    const apiKey = await this.getApiKey();
    if (!apiKey) return [];

    const q = (queryText || filters.genre || filters.category || 'film').trim();
    const params = new URLSearchParams({
      key: apiKey,
      q,
      per_page: String(Math.min(Number(filters.limit) || 15, 30)),
      page: String(Number(filters.page) || 1),
    });

    const res = await fetch(`${this.baseUrl}?${params.toString()}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Pixabay API failed: HTTP ${res.status}`);

    const data = await res.json();
    const hits = data.hits || [];

    return hits.map((h) => {
      const mp4 = h.videos?.medium?.url || h.videos?.small?.url || h.videos?.large?.url || null;
      const thumb = h.videos?.medium?.thumbnail || h.videos?.small?.thumbnail || null;

      return {
        source: this.name,
        externalId: String(h.id),
        title: h.tags ? `Pixabay: ${h.tags}` : `Pixabay Video #${h.id}`,
        description: `Duration: ${h.duration || 0}s — Tags: ${h.tags || ''}`,
        originalLanguage: filters.language || 'en',
        country: null,
        releaseYear: null,
        genre: h.tags || 'Film',
        durationSeconds: Number(h.duration) || null,
        posterUrl: thumb,
        originalUrl: h.pageURL,
        officialViewingUrl: h.pageURL,
        downloadUrl: mp4,
        permitsImport: Boolean(mp4),
        licenseInfo: 'Pixabay Content License (Free Commercial Use)',
        attributionText: h.user ? `Video by ${h.user} on Pixabay` : 'Pixabay',
        availableFormats: mp4 ? ['mp4'] : [],
      };
    });
  }

  async testConnection() {
    const apiKey = await this.getApiKey();
    if (!apiKey) return { ok: false, message: 'PIXABAY_API_KEY is not configured' };
    const res = await fetch(`${this.baseUrl}?key=${encodeURIComponent(apiKey)}&q=film&per_page=3`, {
      signal: AbortSignal.timeout(8000),
    });
    return {
      ok: res.ok,
      message: res.ok ? 'Connected to Pixabay Video API' : `Pixabay returned HTTP ${res.status}`,
    };
  }
}

module.exports = new PixabayVideoConnector();
