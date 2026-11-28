const { BaseSourceConnector } = require('./BaseSourceConnector');

class HtmlCatalogConnector extends BaseSourceConnector {
  constructor(name, options = {}) {
    super(name, {
      displayName: options.displayName || name,
      baseUrl: options.baseUrl || '',
      sourceType: options.sourceType || 'streaming_api',
      permitsImport: false,
    });
  }

  resolveUrl(href, base) {
    if (!href) return null;
    try {
      return new URL(href, base).toString();
    } catch (_) {
      return null;
    }
  }

  decodeHtml(str = '') {
    return String(str)
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
  }

  extractFromJsonLd(html, baseUrl) {
    const items = [];
    const matches = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
    for (const m of matches) {
      try {
        const json = JSON.parse(m[1]);
        const list = Array.isArray(json)
          ? json
          : json.itemListElement
            ? json.itemListElement.map((el) => el.item || el)
            : [json];

        for (const entry of list) {
          if (!entry || typeof entry !== 'object') continue;
          const type = String(entry['@type'] || '').toLowerCase();
          if (!/(movie|video|tvseries|creativework|listitem)/.test(type)) continue;
          const title = this.decodeHtml(entry.name || entry.headline || '');
          const link = this.resolveUrl(entry.url || entry['@id'], baseUrl);
          if (!title || !link) continue;
          const poster = this.resolveUrl(
            typeof entry.image === 'string'
              ? entry.image
              : entry.image?.url || entry.thumbnailUrl,
            baseUrl
          );
          items.push({
            title,
            description: this.decodeHtml(entry.description || ''),
            posterUrl: poster,
            originalUrl: link,
            genre: Array.isArray(entry.genre) ? entry.genre.join(', ') : entry.genre || 'AI Film',
          });
        }
      } catch (_) {}
    }
    return items;
  }

  extractFromCards(html, baseUrl) {
    const items = [];
    const anchorRegex = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = anchorRegex.exec(html)) !== null) {
      const href = match[1];
      const inner = match[2];
      if (!inner || inner.length > 3500) continue;
      if (/^(mailto:|tel:|javascript:)/i.test(href)) continue;
      if (/\/(login|signup|register|privacy|terms|about|contact|pricing|faq|tag|category)\b/i.test(href)) {
        continue;
      }

      const imgMatch = inner.match(/<img\b[^>]*>/i);
      if (!imgMatch) continue;
      const imgTag = imgMatch[0];
      const src =
        (imgTag.match(/\bsrc=["']([^"']+)["']/i) || [])[1] ||
        (imgTag.match(/\bdata-src=["']([^"']+)["']/i) || [])[1];
      const alt = (imgTag.match(/\balt=["']([^"']*)["']/i) || [])[1] || '';

      const heading =
        (inner.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i) || [])[1] ||
        (inner.match(/title=["']([^"']+)["']/i) || [])[1] ||
        alt;

      const cleanTitle = this.decodeHtml(String(heading || '').replace(/<[^>]+>/g, ''));
      const fullUrl = this.resolveUrl(href, baseUrl);
      const posterUrl = this.resolveUrl(src, baseUrl);

      if (!cleanTitle || cleanTitle.length < 3 || !fullUrl || !posterUrl) continue;
      if (/logo|icon|avatar|favicon|badge/i.test(posterUrl) && cleanTitle.length < 8) continue;

      items.push({
        title: cleanTitle.slice(0, 180),
        description: `AI Film / Video discovered from ${this.displayName}`,
        posterUrl,
        originalUrl: fullUrl,
        genre: 'AI Film',
      });
    }
    return items;
  }

  async search(queryText = '', filters = {}) {
    const targetUrl = filters.baseUrl || this.baseUrl;
    if (!targetUrl) return [];

    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      throw new Error(`${this.displayName} returned HTTP ${res.status}`);
    }

    const html = await res.text();
    if (/cf-browser-verification|Just a moment|Attention Required/i.test(html)) {
      throw new Error(`${this.displayName} is protected by a bot challenge`);
    }

    const raw = [
      ...this.extractFromJsonLd(html, targetUrl),
      ...this.extractFromCards(html, targetUrl),
    ];

    const q = String(queryText || '').trim().toLowerCase();
    const seen = new Set();
    const limit = Math.min(Number(filters.limit) || 12, 24);
    const results = [];

    for (const item of raw) {
      if (seen.has(item.originalUrl)) continue;
      seen.add(item.originalUrl);

      if (q) {
        const hay = `${item.title} ${item.description} ${item.genre}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      results.push({
        source: this.name,
        externalId: Buffer.from(item.originalUrl).toString('base64url').slice(0, 48),
        title: item.title,
        description: item.description,
        originalLanguage: filters.language || 'en',
        country: null,
        releaseYear: null,
        genre: item.genre || 'AI Film',
        durationSeconds: null,
        posterUrl: item.posterUrl,
        originalUrl: item.originalUrl,
        officialViewingUrl: item.originalUrl,
        downloadUrl: null,
        permitsImport: false,
        licenseInfo: `${this.displayName} (Metadata & Official Viewing Link Only)`,
        attributionText: `Discovered via ${this.displayName}`,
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
      ok: res.ok || res.status === 405,
      message:
        res.ok || res.status === 405
          ? `Connected to ${this.displayName}`
          : `${this.displayName} returned HTTP ${res.status}`,
    };
  }
}

module.exports = { HtmlCatalogConnector };
