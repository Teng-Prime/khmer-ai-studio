const { BaseSourceConnector } = require('./BaseSourceConnector');
const { query } = require('../../config/database');
const { decrypt } = require('../../utils/encryption');

class WatchmodeConnector extends BaseSourceConnector {
  constructor() {
    super('watchmode', {
      displayName: 'Watchmode (Streaming Availability)',
      baseUrl: 'https://api.watchmode.com/v1',
      sourceType: 'streaming_api',
      permitsImport: false,
    });
  }

  async getApiKey() {
    if (process.env.WATCHMODE_API_KEY) return process.env.WATCHMODE_API_KEY;
    try {
      const rows = await query(
        `SELECT mss.api_key_encrypted
         FROM movie_source_settings mss
         INNER JOIN movie_sources ms ON ms.id = mss.source_id
         WHERE ms.name = 'watchmode' LIMIT 1`
      );
      if (rows[0]?.api_key_encrypted) {
        const plain = decrypt(rows[0].api_key_encrypted);
        if (plain) return plain;
      }
    } catch (_) {
      // ignore
    }
    throw new Error('Watchmode API key not configured');
  }

  async search(queryText = '', filters = {}) {
    const apiKey = await this.getApiKey();
    const q = queryText && queryText.trim() ? queryText.trim() : 'movie';
    const params = new URLSearchParams({
      apiKey,
      search_field: 'name',
      search_value: q,
    });

    const res = await fetch(`${this.baseUrl}/search/?${params.toString()}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Watchmode search failed (${res.status})`);
    const data = await res.json();

    return (data.title_results || []).slice(0, filters.limit || 15).map((item) => {
      const officialUrl = `https://www.watchmode.com/title/${item.id}`;
      return {
        externalId: String(item.id),
        sourceName: this.name,
        sourceWebsite: 'watchmode.com',
        originalMovieUrl: officialUrl,
        officialViewingUrl: officialUrl,
        title: item.name,
        description: `Streaming availability (${item.type || 'movie'})`,
        posterUrl: item.image_url || null,
        duration: null,
        releaseYear: item.year || null,
        originalLanguage: filters.language || 'en',
        country: null,
        genre: null,
        director: null,
        actors: null,
        category: filters.category || 'popular',
        licenseInfo: 'Official Streaming Availability Link Only',
        importPermissionStatus: 'metadata_only',
        permitsImport: false,
        downloadUrl: null,
        attributionText: `Streaming info via Watchmode (${officialUrl})`,
      };
    });
  }

  async getMetadata(externalId) {
    const apiKey = await this.getApiKey();
    const res = await fetch(
      `${this.baseUrl}/title/${encodeURIComponent(externalId)}/details/?apiKey=${encodeURIComponent(apiKey)}&append_to_response=sources`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!res.ok) throw new Error(`Watchmode details failed (${res.status})`);
    const item = await res.json();
    const officialSource = item.sources?.[0]?.web_url || `https://www.watchmode.com/title/${item.id}`;

    return {
      externalId: String(item.id),
      sourceName: this.name,
      sourceWebsite: 'watchmode.com',
      originalMovieUrl: officialSource,
      officialViewingUrl: officialSource,
      title: item.title,
      description: item.plot_overview || '',
      posterUrl: item.poster || null,
      duration: item.runtime_minutes ? item.runtime_minutes * 60 : null,
      releaseYear: item.year || null,
      originalLanguage: item.original_language || 'en',
      genre: (item.genre_names || []).join(', '),
      licenseInfo: 'Official Streaming Availability Link Only',
      importPermissionStatus: 'metadata_only',
      permitsImport: false,
      downloadUrl: null,
      attributionText: `Streaming info via Watchmode (${officialSource})`,
    };
  }

  async testConnection() {
    const apiKey = await this.getApiKey();
    const res = await fetch(`${this.baseUrl}/sources/?apiKey=${encodeURIComponent(apiKey)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Watchmode returned HTTP ${res.status}`);
    return { ok: true, message: 'Connected to Watchmode API' };
  }
}

module.exports = new WatchmodeConnector();
