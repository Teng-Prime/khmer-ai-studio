const { BaseSourceConnector } = require('./BaseSourceConnector');

class NasaVideoConnector extends BaseSourceConnector {
  constructor() {
    super('nasa_videos', {
      displayName: 'NASA Video Library (Public Domain)',
      baseUrl: 'https://images-api.nasa.gov',
      sourceType: 'public_domain',
      permitsImport: true,
    });
  }

  async resolveMp4FromCollection(collectionUrl) {
    if (!collectionUrl) return null;
    try {
      const res = await fetch(collectionUrl, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      const assets = await res.json();
      if (!Array.isArray(assets)) return null;
      return (
        assets.find((u) => typeof u === 'string' && u.endsWith('~medium.mp4')) ||
        assets.find((u) => typeof u === 'string' && u.endsWith('~small.mp4')) ||
        assets.find((u) => typeof u === 'string' && u.endsWith('.mp4')) ||
        null
      );
    } catch (_) {
      return null;
    }
  }

  async search(queryText = '', filters = {}) {
    const catQueries = {
      popular: 'earth space documentary',
      latest: 'artemis launch',
      animation: 'animation simulation',
      public_domain: 'apollo moon landing',
      english: 'astronaut interview',
    };

    const q = (queryText || filters.genre || catQueries[filters.category] || 'space documentary').trim();
    const limit = Math.min(Number(filters.limit) || 12, 20);

    const params = new URLSearchParams({
      q,
      media_type: 'video',
      page: String(filters.page || 1),
    });
    if (filters.year) {
      params.set('year_start', String(filters.year));
      params.set('year_end', String(filters.year));
    }

    const res = await fetch(`${this.baseUrl}/search?${params.toString()}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      throw new Error(`NASA Video API failed: HTTP ${res.status}`);
    }

    const data = await res.json();
    const items = (data?.collection?.items || []).slice(0, limit);

    const results = await Promise.all(
      items.map(async (item) => {
        const meta = item.data?.[0] || {};
        const nasaId = meta.nasa_id || '';
        const poster = item.links?.find((l) => l.rel === 'preview')?.href || null;
        const mp4Url = await this.resolveMp4FromCollection(item.href);

        return {
          source: this.name,
          externalId: nasaId,
          title: meta.title || nasaId || 'NASA Video',
          description: meta.description || '',
          originalLanguage: 'en',
          country: 'US',
          releaseYear: meta.date_created ? Number(String(meta.date_created).slice(0, 4)) : null,
          genre: Array.isArray(meta.keywords) ? meta.keywords.slice(0, 3).join(', ') : 'Documentary',
          durationSeconds: null,
          posterUrl: poster,
          originalUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
          officialViewingUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
          downloadUrl: mp4Url ? mp4Url.replace(/^http:\/\//, 'https://') : null,
          permitsImport: Boolean(mp4Url),
          licenseInfo: 'Public Domain (NASA Media Usage Guidelines)',
          attributionText: 'Courtesy of NASA (images.nasa.gov)',
          availableFormats: mp4Url ? ['mp4'] : [],
        };
      })
    );

    return results.filter((r) => r.downloadUrl);
  }

  async getMetadata(externalId) {
    const res = await fetch(
      `${this.baseUrl}/search?nasa_id=${encodeURIComponent(externalId)}&media_type=video`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!res.ok) throw new Error(`NASA metadata failed (${res.status})`);
    const data = await res.json();
    const item = data?.collection?.items?.[0];
    if (!item) throw new Error('NASA video not found');
    const meta = item.data?.[0] || {};
    const mp4Url = await this.resolveMp4FromCollection(item.href);
    return {
      source: this.name,
      externalId,
      title: meta.title || externalId,
      description: meta.description || '',
      originalLanguage: 'en',
      posterUrl: item.links?.find((l) => l.rel === 'preview')?.href || null,
      originalUrl: `https://images.nasa.gov/details/${encodeURIComponent(externalId)}`,
      downloadUrl: mp4Url ? mp4Url.replace(/^http:\/\//, 'https://') : null,
      permitsImport: Boolean(mp4Url),
      licenseInfo: 'Public Domain (NASA Media Usage Guidelines)',
      availableFormats: mp4Url ? ['mp4'] : [],
    };
  }

  async testConnection() {
    const res = await fetch(`${this.baseUrl}/search?q=apollo&media_type=video`, {
      signal: AbortSignal.timeout(8000),
    });
    return {
      ok: res.ok,
      message: res.ok
        ? 'Connected to NASA Video Library (Public Domain MP4 imports enabled)'
        : `NASA API returned HTTP ${res.status}`,
    };
  }
}

module.exports = new NasaVideoConnector();
