const { BaseSourceConnector } = require('./BaseSourceConnector');

const CATEGORY_LOCALE_PATH = {
  chinese: '/zhHans',
  korean: '/ko',
  japanese: '/ja',
  thai: '/th',
};

const LANGUAGE_LOCALE_PATH = {
  zh: '/zhHans',
  ko: '/ko',
  ja: '/ja',
  th: '/th',
  es: '/es',
  fr: '/fr',
  de: '/de',
  pt: '/pt',
  ar: '/ar',
  en: '',
};

class DramaBoxConnector extends BaseSourceConnector {
  constructor() {
    super('dramabox', {
      displayName: 'DramaBox (Short Dramas)',
      baseUrl: 'https://www.dramaboxdb.com',
      sourceType: 'streaming_api',
      permitsImport: false,
    });
  }

  extractNextData(html) {
    const match = String(html || '').match(
      /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
    );
    if (!match) return null;
    return JSON.parse(match[1]);
  }

  resolveLocalePrefix(filters = {}) {
    if (filters.language && LANGUAGE_LOCALE_PATH[filters.language] !== undefined) {
      return LANGUAGE_LOCALE_PATH[filters.language];
    }
    if (filters.category && CATEGORY_LOCALE_PATH[filters.category]) {
      return CATEGORY_LOCALE_PATH[filters.category];
    }
    return '';
  }

  normalizeItem(item, language = 'en') {
    const bookId = String(item.bookId || item.originalBookId || '');
    const slug = item.bookNameEn ? `/${item.bookNameEn}` : '';
    const genres = Array.isArray(item.typeTwoNames)
      ? item.typeTwoNames.join(', ')
      : Array.isArray(item.tags)
        ? item.tags.join(', ')
        : item.typeTwoName || 'Drama';

    const chapters = Number(item.chapterCount) || 0;
    return {
      source: this.name,
      externalId: bookId,
      title: item.bookName || item.name || 'Untitled Drama',
      description: item.introduction || '',
      originalLanguage: language || 'en',
      country: null,
      releaseYear: null,
      genre: genres,
      durationSeconds: chapters > 0 ? chapters * 90 : null,
      posterUrl: item.coverWap || item.cover || null,
      originalUrl: `${this.baseUrl}/movie/${bookId}${slug}`,
      officialViewingUrl: `${this.baseUrl}/movie/${bookId}${slug}`,
      downloadUrl: null,
      permitsImport: false,
      licenseInfo: 'DramaBox Official Streaming (Metadata & Viewing Link Only)',
      attributionText: 'Metadata via DramaBox (dramaboxdb.com)',
      availableFormats: [],
    };
  }

  async search(queryText = '', filters = {}) {
    if (!queryText && filters.category === 'public_domain') {
      return [];
    }
    const limit = Math.min(Number(filters.limit) || 20, 40);
    const localePrefix = this.resolveLocalePrefix(filters);
    const searchTerm = (queryText || filters.actor || '').trim();
    const detectedLang = filters.language || (localePrefix === '/zhHans' ? 'zh' : localePrefix.replace('/', '') || 'en');

    const url = searchTerm
      ? `${this.baseUrl}${localePrefix}/search?searchValue=${encodeURIComponent(searchTerm)}`
      : `${this.baseUrl}${localePrefix}/`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new Error(`DramaBox request failed: HTTP ${res.status}`);
    }

    const html = await res.text();
    const nextData = this.extractNextData(html);
    const pageProps = nextData?.props?.pageProps || {};

    let rawItems = [];
    if (searchTerm) {
      rawItems = Array.isArray(pageProps.bookList) ? pageProps.bookList : [];
    } else {
      if (Array.isArray(pageProps.bigList)) {
        rawItems.push(...pageProps.bigList);
      }
      if (Array.isArray(pageProps.smallData)) {
        for (const section of pageProps.smallData) {
          if (Array.isArray(section.items)) {
            rawItems.push(...section.items);
          }
        }
      }
    }

    const seen = new Set();
    const normalized = [];
    for (const item of rawItems) {
      const id = String(item.bookId || item.originalBookId || '');
      if (!id || seen.has(id)) continue;
      seen.add(id);

      const doc = this.normalizeItem(item, detectedLang);
      if (
        filters.genre &&
        !String(doc.genre || '').toLowerCase().includes(String(filters.genre).toLowerCase())
      ) {
        continue;
      }
      normalized.push(doc);
      if (normalized.length >= limit) break;
    }

    return normalized;
  }

  async getMetadata(externalId) {
    const res = await fetch(`${this.baseUrl}/movie/${encodeURIComponent(externalId)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      throw new Error(`DramaBox metadata failed: HTTP ${res.status}`);
    }
    const html = await res.text();
    const nextData = this.extractNextData(html);
    const bookInfo = nextData?.props?.pageProps?.bookInfo;
    if (!bookInfo) {
      throw new Error('DramaBox title metadata not found');
    }
    return this.normalizeItem(bookInfo, 'en');
  }

  async checkImportPermission(item) {
    return {
      permitted: false,
      reason:
        'DramaBox provides commercial streaming only and does not authorize video file downloads. Use the official viewing link.',
      officialViewingUrl: item?.officialViewingUrl || item?.originalUrl || this.baseUrl,
      licenseInfo: 'DramaBox Official Streaming',
    };
  }

  async testConnection() {
    const res = await fetch(this.baseUrl, {
      method: 'HEAD',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)' },
      signal: AbortSignal.timeout(10000),
    });
    return {
      ok: res.ok,
      message: res.ok
        ? 'Connected to DramaBox (dramaboxdb.com) — metadata & official viewing links available'
        : `DramaBox returned HTTP ${res.status}`,
    };
  }
}

module.exports = new DramaBoxConnector();
