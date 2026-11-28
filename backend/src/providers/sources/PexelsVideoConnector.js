const { BaseSourceConnector } = require('./BaseSourceConnector');
const { query } = require('../../config/database');
const { decrypt } = require('../../utils/encryption');

class PexelsVideoConnector extends BaseSourceConnector {
  constructor() {
    super('pexels', {
      displayName: 'Pexels Videos (Free Stock & Film)',
      baseUrl: 'https://api.pexels.com/videos',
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
         WHERE ms.name = 'pexels' LIMIT 1`
      );
      if (rows[0]?.api_key_encrypted) {
        return decrypt(rows[0].api_key_encrypted);
      }
    } catch (_) {}
    return process.env.PEXELS_API_KEY || null;
  }

  async search(queryText = '', filters = {}) {
    const apiKey = await this.getApiKey();
    if (!apiKey) return [];

    const q = (queryText || filters.genre || filters.category || 'cinema').trim();
    const perPage = Math.min(Number(filters.limit) || 15, 30);
    const page = Number(filters.page) || 1;

    const url =
      !queryText && filters.category === 'popular'
        ? `${this.baseUrl}/popular?per_page=${perPage}&page=${page}`
        : `${this.baseUrl}/search?query=${encodeURIComponent(q)}&per_page=${perPage}&page=${page}`;

    const res = await fetch(url, {
      headers: { Authorization: apiKey },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Pexels API failed: HTTP ${res.status}`);

    const data = await res.json();
    const videos = data.videos || [];

    return videos.map((v) => {
      const mp4 =
        v.video_files?.find((f) => f.file_type === 'video/mp4' && f.quality === 'hd') ||
        v.video_files?.find((f) => f.file_type === 'video/mp4') ||
        v.video_files?.[0];

      return {
        source: this.name,
        externalId: String(v.id),
        title: `Pexels Video #${v.id}${v.user?.name ? ` by ${v.user.name}` : ''}`,
        description: `Duration: ${v.duration || 0}s — Free commercial-use stock video from Pexels.`,
        originalLanguage: filters.language || 'en',
        country: null,
        releaseYear: null,
        genre: q,
        durationSeconds: Number(v.duration) || null,
        posterUrl: v.image || null,
        originalUrl: v.url,
        officialViewingUrl: v.url,
        downloadUrl: mp4?.link || null,
        permitsImport: Boolean(mp4?.link),
        licenseInfo: 'Pexels License (Free for Commercial & Personal Use)',
        attributionText: v.user?.name ? `Video by ${v.user.name} on Pexels` : 'Pexels',
        availableFormats: mp4?.link ? ['mp4'] : [],
      };
    });
  }

  async testConnection() {
    const apiKey = await this.getApiKey();
    if (!apiKey) return { ok: false, message: 'PEXELS_API_KEY is not configured' };
    const res = await fetch(`${this.baseUrl}/popular?per_page=1`, {
      headers: { Authorization: apiKey },
      signal: AbortSignal.timeout(8000),
    });
    return {
      ok: res.ok,
      message: res.ok ? 'Connected to Pexels Video API' : `Pexels returned HTTP ${res.status}`,
    };
  }
}

module.exports = new PexelsVideoConnector();
