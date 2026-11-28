const { BaseSourceConnector } = require('./BaseSourceConnector');

class InternetArchiveConnector extends BaseSourceConnector {
  constructor() {
    super('internet_archive', {
      displayName: 'Internet Archive (Public Domain)',
      baseUrl: 'https://archive.org',
      sourceType: 'public_domain',
      permitsImport: true,
    });
  }

  /**
   * Search public-domain / CC movies on archive.org using advancedsearch.php.
   */
  async search(queryText = '', filters = {}) {
    const terms = ['mediatype:(movies)'];
    if (queryText && queryText.trim()) {
      terms.push(`(${queryText.trim()})`);
    } else if (filters.category) {
      const catMap = {
        popular: 'collection:(feature_films)',
        latest: 'collection:(opensource_movies)',
        chinese: 'subject:(chinese OR china OR hong kong)',
        korean: 'subject:(korea OR korean)',
        japanese: 'subject:(japan OR japanese OR anime)',
        thai: 'subject:(thailand OR thai)',
        english: 'language:(eng OR English)',
        animation: 'subject:(animation OR cartoon)',
        tv_series: 'subject:(television OR series)',
        public_domain: 'licenseurl:(*publicdomain* OR *creativecommons*)',
      };
      terms.push(catMap[filters.category] || 'collection:(feature_films)');
    } else {
      terms.push('collection:(feature_films)');
    }

    if (filters.year) terms.push(`year:${Number(filters.year)}`);
    if (filters.language) {
      const langMap = {
        en: '(eng OR English)',
        zh: '(chi OR zho OR Chinese)',
        ko: '(kor OR Korean)',
        ja: '(jpn OR Japanese)',
        th: '(tha OR Thai)',
      };
      terms.push(`language:${langMap[filters.language] || `(${filters.language})`}`);
    }
    if (filters.genre) terms.push(`subject:(${filters.genre})`);

    const params = new URLSearchParams({
      q: terms.join(' AND '),
      'fl[]': 'identifier,title,description,year,language,licenseurl,creator,runtime,downloads',
      sort: filters.category === 'latest' ? 'addeddate desc' : 'downloads desc',
      rows: String(filters.limit || 18),
      page: String(filters.page || 1),
      output: 'json',
    });

    const url = `https://archive.org/advancedsearch.php?${params.toString()}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      throw new Error(`Internet Archive search failed (${res.status})`);
    }
    const data = await res.json();
    const docs = data?.response?.docs || [];

    return docs.map((doc) => {
      const id = doc.identifier;
      const detailsUrl = `https://archive.org/details/${encodeURIComponent(id)}`;
      const license = doc.licenseurl || 'Public Domain / Open License';
      return {
        externalId: id,
        sourceName: this.name,
        sourceWebsite: 'archive.org',
        originalMovieUrl: detailsUrl,
        officialViewingUrl: detailsUrl,
        title: Array.isArray(doc.title) ? doc.title[0] : (doc.title || id),
        description: Array.isArray(doc.description)
          ? doc.description[0]
          : (doc.description || ''),
        posterUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        duration: null,
        releaseYear: doc.year ? Number(doc.year) : null,
        originalLanguage: Array.isArray(doc.language) ? doc.language[0] : (doc.language || 'en'),
        country: null,
        genre: filters.genre || null,
        director: Array.isArray(doc.creator) ? doc.creator[0] : (doc.creator || null),
        actors: null,
        category: filters.category || 'public_domain',
        licenseInfo: license,
        importPermissionStatus: 'authorized',
        permitsImport: true,
        downloadUrl: `https://archive.org/download/${encodeURIComponent(id)}`,
        attributionText: `"${doc.title || id}" via Internet Archive (${detailsUrl}) — ${license}`,
      };
    });
  }

  /**
   * Fetch exact MP4/WEBM file URL from archive.org/metadata/{id}.
   */
  async getMetadata(identifier) {
    const cleanId = String(identifier).replace(/^https?:\/\/archive\.org\/details\//, '').split('/')[0];
    const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(cleanId)}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      throw new Error(`Internet Archive metadata failed (${res.status})`);
    }
    const data = await res.json();
    const files = data.files || [];
    const videoFile =
      files.find((f) => /\.mp4$/i.test(f.name) && f.source !== 'metadata') ||
      files.find((f) => /\.(webm|ogv|mkv|mov)$/i.test(f.name));

    const meta = data.metadata || {};
    const detailsUrl = `https://archive.org/details/${encodeURIComponent(cleanId)}`;
    const downloadUrl = videoFile
      ? `https://archive.org/download/${encodeURIComponent(cleanId)}/${encodeURIComponent(videoFile.name)}`
      : null;

    return {
      externalId: cleanId,
      sourceName: this.name,
      sourceWebsite: 'archive.org',
      originalMovieUrl: detailsUrl,
      officialViewingUrl: detailsUrl,
      title: Array.isArray(meta.title) ? meta.title[0] : (meta.title || cleanId),
      description: Array.isArray(meta.description) ? meta.description[0] : (meta.description || ''),
      posterUrl: `https://archive.org/services/img/${encodeURIComponent(cleanId)}`,
      duration: videoFile?.length ? parseFloat(videoFile.length) : null,
      releaseYear: meta.year ? Number(meta.year) : null,
      originalLanguage: Array.isArray(meta.language) ? meta.language[0] : (meta.language || 'en'),
      licenseInfo: meta.licenseurl || 'Public Domain / Creative Commons',
      importPermissionStatus: downloadUrl ? 'authorized' : 'metadata_only',
      permitsImport: Boolean(downloadUrl),
      downloadUrl,
      fileFormat: videoFile ? videoFile.name.split('.').pop().toLowerCase() : null,
      fileSize: videoFile?.size ? Number(videoFile.size) : null,
      attributionText: `"${meta.title || cleanId}" via Internet Archive (${detailsUrl})`,
    };
  }

  async testConnection() {
    const items = await this.search('chaplin', { limit: 1 });
    return {
      ok: true,
      message: 'Connected to Internet Archive public API',
      sampleCount: items.length,
    };
  }
}

module.exports = new InternetArchiveConnector();
