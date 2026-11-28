const cheerio = require('cheerio');
const { BaseSourceConnector } = require('./BaseSourceConnector');

class HongguoConnector extends BaseSourceConnector {
  constructor() {
    super('hongguoduanju', {
      displayName: 'Hongguo Short Drama (红果短剧)',
      baseUrl: 'https://hongguoduanju.com',
      sourceType: 'streaming_api',
      permitsImport: false,
    });
  }

  resolveTargetPath(filters = {}) {
    if (filters.category === 'popular') return '/rank/hot-drama';
    if (filters.category === 'animation') return '/category/comic-drama';
    if (filters.category === 'chinese' || filters.category === 'tv_series') return '/category/real-drama';
    if (filters.category === 'latest') return '/rank/hot-ai-drama';
    return '/';
  }

  async search(queryText = '', filters = {}) {
    if (!queryText && filters.category === 'public_domain') {
      return [];
    }

    const targetPath = this.resolveTargetPath(filters);
    const url = `${this.baseUrl}${targetPath}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      throw new Error(`Hongguo returned HTTP ${res.status}`);
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const grouped = new Map();

    $('a[href*="/detail?series_id="]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const idMatch = href.match(/series_id=([0-9]+)/);
      if (!idMatch) return;
      const seriesId = idMatch[1];

      if (!grouped.has(seriesId)) {
        grouped.set(seriesId, {
          seriesId,
          title: '',
          posterUrl: null,
          originalUrl: `${this.baseUrl}/detail?series_id=${seriesId}`,
        });
      }

      const entry = grouped.get(seriesId);
      const text = $(el).text().trim().replace(/\s+/g, ' ');
      const img = $(el).find('img').attr('src') || $(el).find('img').attr('data-src');

      if (img && !entry.posterUrl) {
        entry.posterUrl = img.startsWith('//') ? `https:${img}` : img;
      }
      if (text && !/^\d+$/.test(text) && text.length > entry.title.length) {
        entry.title = text;
      }
    });

    const q = String(queryText || '').trim().toLowerCase();
    const limit = Math.min(Number(filters.limit) || 18, 30);
    const results = [];

    for (const item of grouped.values()) {
      if (!item.title) continue;
      if (q && !item.title.toLowerCase().includes(q)) continue;

      results.push({
        source: this.name,
        externalId: item.seriesId,
        title: item.title,
        description: 'Chinese Short Drama from Hongguo (红果短剧). Metadata & official viewing link only.',
        originalLanguage: 'zh',
        country: 'CN',
        releaseYear: null,
        genre: 'Short Drama',
        durationSeconds: null,
        posterUrl: item.posterUrl,
        originalUrl: item.originalUrl,
        officialViewingUrl: item.originalUrl,
        downloadUrl: null,
        permitsImport: false,
        licenseInfo: 'Hongguo Official Streaming (Metadata & Viewing Link Only)',
        attributionText: 'Metadata via Hongguo Short Drama (hongguoduanju.com)',
        availableFormats: [],
      });

      if (results.length >= limit) break;
    }

    return results;
  }

  async testConnection() {
    const res = await fetch(this.baseUrl, {
      method: 'HEAD',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)' },
      signal: AbortSignal.timeout(8000),
    });
    return {
      ok: res.ok,
      message: res.ok
        ? 'Connected to Hongguo Short Drama (hongguoduanju.com) — metadata & official viewing links'
        : `Hongguo returned HTTP ${res.status}`,
    };
  }
}

module.exports = new HongguoConnector();
