const { BaseSourceConnector } = require('./BaseSourceConnector');

class WikimediaCommonsConnector extends BaseSourceConnector {
  constructor() {
    super('wikimedia_commons', {
      displayName: 'Wikimedia Commons (CC Video)',
      baseUrl: 'https://commons.wikimedia.org',
      sourceType: 'creative_commons',
      permitsImport: true,
    });
    this.apiUrl = 'https://commons.wikimedia.org/w/api.php';
  }

  /**
   * Search openly licensed CC/Public Domain videos on Wikimedia Commons (srnamespace=6).
   */
  async search(queryText = '', filters = {}) {
    const catMap = {
      popular: 'film filetype:video',
      latest: 'short film filetype:video',
      chinese: 'china OR chinese film filetype:video',
      korean: 'korea OR korean film filetype:video',
      japanese: 'japan OR japanese film filetype:video',
      thai: 'thailand OR thai film filetype:video',
      english: 'english movie filetype:video',
      animation: 'animation cartoon filetype:video',
      tv_series: 'television series filetype:video',
      public_domain: 'public domain movie filetype:video',
    };
    const q =
      queryText && queryText.trim()
        ? `${queryText.trim()} filetype:video`
        : catMap[filters.category] || 'film filetype:video';
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch: q,
      gsrlimit: String(Math.min(20, filters.limit || 12)),
      prop: 'videoinfo|imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      iiurlwidth: '400',
      format: 'json',
      origin: '*',
    });

    const res = await fetch(`${this.apiUrl}?${params.toString()}`, {
      headers: { 'User-Agent': 'AIKhmerMovieStudio/1.0' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      throw new Error(`Wikimedia Commons search failed (${res.status})`);
    }
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});

    return pages
      .map((p) => {
        const info = (p.videoinfo && p.videoinfo[0]) || (p.imageinfo && p.imageinfo[0]);
        if (!info || !info.url) return null;
        const extMeta = info.extmetadata || {};
        const license = extMeta.LicenseShortName?.value || 'Creative Commons / Public Domain';
        const pageUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`;
        const cleanTitle = p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' ');

        return {
          externalId: String(p.pageid),
          sourceName: this.name,
          sourceWebsite: 'commons.wikimedia.org',
          originalMovieUrl: pageUrl,
          officialViewingUrl: pageUrl,
          title: cleanTitle,
          description: extMeta.ImageDescription?.value?.replace(/<[^>]+>/g, '').slice(0, 300) || '',
          posterUrl: info.thumburl || null,
          duration: info.duration || null,
          releaseYear: null,
          originalLanguage: filters.language || 'en',
          country: null,
          genre: filters.genre || null,
          director: extMeta.Artist?.value?.replace(/<[^>]+>/g, '') || null,
          actors: null,
          category: filters.category || 'public_domain',
          licenseInfo: license,
          importPermissionStatus: 'authorized',
          permitsImport: true,
          downloadUrl: info.url,
          attributionText: `"${cleanTitle}" via Wikimedia Commons (${pageUrl}) — License: ${license}`,
        };
      })
      .filter(Boolean);
  }

  async getMetadata(pageIdOrTitle) {
    const isId = /^\d+$/.test(String(pageIdOrTitle));
    const params = new URLSearchParams({
      action: 'query',
      ...(isId ? { pageids: String(pageIdOrTitle) } : { titles: String(pageIdOrTitle) }),
      prop: 'videoinfo|imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      iiurlwidth: '400',
      format: 'json',
      origin: '*',
    });

    const res = await fetch(`${this.apiUrl}?${params.toString()}`, {
      headers: { 'User-Agent': 'AIKhmerMovieStudio/1.0' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Wikimedia Commons metadata failed (${res.status})`);
    const data = await res.json();
    const page = Object.values(data?.query?.pages || {})[0];
    const info = page?.videoinfo?.[0] || page?.imageinfo?.[0];
    if (!page || !info) throw new Error('Wikimedia Commons video not found');

    const extMeta = info.extmetadata || {};
    const license = extMeta.LicenseShortName?.value || 'Creative Commons / Public Domain';
    const pageUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;
    const cleanTitle = page.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' ');

    return {
      externalId: String(page.pageid),
      sourceName: this.name,
      sourceWebsite: 'commons.wikimedia.org',
      originalMovieUrl: pageUrl,
      officialViewingUrl: pageUrl,
      title: cleanTitle,
      description: extMeta.ImageDescription?.value?.replace(/<[^>]+>/g, '').slice(0, 500) || '',
      posterUrl: info.thumburl || null,
      duration: info.duration || null,
      licenseInfo: license,
      importPermissionStatus: 'authorized',
      permitsImport: true,
      downloadUrl: info.url,
      fileSize: info.size || null,
      attributionText: `"${cleanTitle}" via Wikimedia Commons (${pageUrl}) — ${license}`,
    };
  }

  async testConnection() {
    const items = await this.search('nature', { limit: 1 });
    return {
      ok: true,
      message: 'Connected to Wikimedia Commons MediaWiki API',
      sampleCount: items.length,
    };
  }
}

module.exports = new WikimediaCommonsConnector();
