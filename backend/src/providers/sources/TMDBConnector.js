const { BaseSourceConnector } = require('./BaseSourceConnector');
const { query } = require('../../config/database');
const { decrypt } = require('../../utils/encryption');

class TMDBConnector extends BaseSourceConnector {
  constructor() {
    super('tmdb', {
      displayName: 'TMDB (Metadata & Discovery API)',
      baseUrl: 'https://api.themoviedb.org/3',
      sourceType: 'metadata_api',
      permitsImport: false,
    });
  }

  async getApiKey() {
    if (process.env.TMDB_API_KEY) return process.env.TMDB_API_KEY;
    try {
      const rows = await query(
        `SELECT mss.api_key_encrypted
         FROM movie_source_settings mss
         INNER JOIN movie_sources ms ON ms.id = mss.source_id
         WHERE ms.name = 'tmdb' LIMIT 1`
      );
      if (rows[0]?.api_key_encrypted) {
        const plain = decrypt(rows[0].api_key_encrypted);
        if (plain) return plain;
      }
    } catch (_) {
      // ignore
    }
    throw new Error('TMDB API key not configured');
  }

  async search(queryText = '', filters = {}) {
    const apiKey = await this.getApiKey();
    const isTv = filters.category === 'tv_series';
    const mediaType = isTv ? 'tv' : 'movie';

    let endpoint = '';
    const params = new URLSearchParams({
      api_key: apiKey,
      page: String(filters.page || 1),
      include_adult: 'false',
    });

    if (queryText && queryText.trim()) {
      endpoint = `/search/${mediaType}`;
      params.set('query', queryText.trim());
      if (filters.year) params.set(isTv ? 'first_air_date_year' : 'year', String(filters.year));
    } else {
      endpoint = `/discover/${mediaType}`;
      params.set('sort_by', filters.category === 'latest' ? 'primary_release_date.desc' : 'popularity.desc');
      if (filters.year) params.set(isTv ? 'first_air_date_year' : 'primary_release_year', String(filters.year));
      if (filters.language) params.set('with_original_language', filters.language);
      if (filters.country) params.set('with_origin_country', filters.country);
      if (filters.category === 'chinese') params.set('with_original_language', 'zh');
      if (filters.category === 'korean') params.set('with_original_language', 'ko');
      if (filters.category === 'japanese') params.set('with_original_language', 'ja');
      if (filters.category === 'thai') params.set('with_original_language', 'th');
      if (filters.category === 'english') params.set('with_original_language', 'en');
      if (filters.category === 'animation') params.set('with_genres', '16');
    }

    const res = await fetch(`${this.baseUrl}${endpoint}?${params.toString()}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`TMDB API error (${res.status})`);
    const data = await res.json();

    return (data.results || []).slice(0, filters.limit || 18).map((item) => {
      const title = item.title || item.name || 'Untitled';
      const dateStr = item.release_date || item.first_air_date || '';
      const year = dateStr ? Number(dateStr.slice(0, 4)) : null;
      const officialUrl = `https://www.themoviedb.org/${mediaType}/${item.id}`;
      return {
        externalId: `${mediaType}:${item.id}`,
        sourceName: this.name,
        sourceWebsite: 'themoviedb.org',
        originalMovieUrl: officialUrl,
        officialViewingUrl: officialUrl,
        title,
        description: item.overview || '',
        posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
        duration: null,
        releaseYear: year,
        originalLanguage: item.original_language || 'en',
        country: Array.isArray(item.origin_country) ? item.origin_country[0] : null,
        genre: null,
        director: null,
        actors: null,
        category: filters.category || 'popular',
        licenseInfo: 'TMDB Metadata Only — Official Viewing Link',
        importPermissionStatus: 'metadata_only',
        permitsImport: false,
        downloadUrl: null,
        attributionText: `Metadata provided by TMDB (${officialUrl})`,
      };
    });
  }

  async getMetadata(externalId) {
    const apiKey = await this.getApiKey();
    const [mediaType, id] = String(externalId).includes(':')
      ? String(externalId).split(':')
      : ['movie', externalId];
    const res = await fetch(`${this.baseUrl}/${mediaType}/${id}?api_key=${encodeURIComponent(apiKey)}&append_to_response=credits`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`TMDB metadata error (${res.status})`);
    const item = await res.json();
    const officialUrl = `https://www.themoviedb.org/${mediaType}/${item.id}`;
    const director = item.credits?.crew?.find((c) => c.job === 'Director')?.name || null;
    const actors = (item.credits?.cast || []).slice(0, 5).map((c) => c.name).join(', ');

    return {
      externalId: `${mediaType}:${item.id}`,
      sourceName: this.name,
      sourceWebsite: 'themoviedb.org',
      originalMovieUrl: officialUrl,
      officialViewingUrl: item.homepage || officialUrl,
      title: item.title || item.name,
      description: item.overview || '',
      posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
      duration: item.runtime ? item.runtime * 60 : null,
      releaseYear: (item.release_date || item.first_air_date || '').slice(0, 4) || null,
      originalLanguage: item.original_language || 'en',
      genre: (item.genres || []).map((g) => g.name).join(', '),
      director,
      actors,
      licenseInfo: 'TMDB Metadata Only — Official Viewing Link',
      importPermissionStatus: 'metadata_only',
      permitsImport: false,
      downloadUrl: null,
      attributionText: `Metadata provided by TMDB (${officialUrl})`,
    };
  }

  async testConnection() {
    const apiKey = await this.getApiKey();
    const res = await fetch(`${this.baseUrl}/configuration?api_key=${encodeURIComponent(apiKey)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`TMDB returned HTTP ${res.status}`);
    return { ok: true, message: 'Connected to TMDB v3 API' };
  }
}

module.exports = new TMDBConnector();
