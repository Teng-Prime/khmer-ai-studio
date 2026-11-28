const { BaseAdapter } = require('./BaseAdapter');
const { resolutionToLabel } = require('./DirectMediaAdapter');

class InternetArchiveScraperAdapter extends BaseAdapter {
  constructor() {
    super({
      name: 'internet_archive_scraper',
      displayName: 'Internet Archive Adapter',
      domains: ['archive.org'],
      detectionMethods: ['archive_metadata_api', 'html_video', 'mp4_variants'],
      downloadCapabilities: { mp4: true, webm: true, mov: false, hls: false, dash: false },
      requiresAuth: false,
    });
  }

  canHandle(targetUrl) {
    try {
      const u = new URL(targetUrl);
      return u.hostname.toLowerCase().endsWith('archive.org') && u.pathname.includes('/details/');
    } catch (_) {
      return false;
    }
  }

  async extract({ url, log = () => {} }) {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/details/')[1] || '';
    const identifier = parts.split('/')[0];
    if (!identifier) {
      throw new Error('Could not extract Archive.org item identifier');
    }

    log(`Querying Internet Archive metadata API for "${identifier}"...`);
    const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Internet Archive metadata API returned ${res.status}`);

    const data = await res.json();
    const meta = data.metadata || {};
    const files = (data.files || []).filter((f) => /\.(mp4|webm|mov)$/i.test(f.name) && f.source !== 'metadata');

    if (files.length === 0) {
      log('No direct MP4/WebM files found in Archive.org item.');
      return { videos: [], drmDetected: false, blockedReason: null };
    }

    const title = Array.isArray(meta.title) ? meta.title[0] : (meta.title || identifier);
    const description = Array.isArray(meta.description) ? meta.description[0] : (meta.description || '');
    const thumbnailUrl = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;

    const qualities = files.map((f) => {
      const w = Number(f.width || 0);
      const h = Number(f.height || 0);
      const format = f.name.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4';
      return {
        label: resolutionToLabel(w, h),
        width: w,
        height: h,
        size: Number(f.size || 0),
        format,
        url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name)}`,
      };
    });

    const primary = qualities.find((q) => q.format === 'mp4') || qualities[0];
    const duration = files[0]?.length ? parseFloat(files[0].length) || 0 : 0;

    log(`Found ${qualities.length} video variant(s) on Internet Archive.`);

    return {
      videos: [
        {
          title,
          description: String(description).slice(0, 500),
          thumbnailUrl,
          sourceUrl: primary.url,
          format: primary.format,
          quality: primary.label,
          width: primary.width,
          height: primary.height,
          duration,
          fileSize: primary.size,
          isDrm: false,
          isDownloadable: true,
          statusNote: `Public Domain / Open License (${meta.licenseurl || 'archive.org'})`,
          qualities,
        },
      ],
      drmDetected: false,
      blockedReason: null,
    };
  }
}

module.exports = new InternetArchiveScraperAdapter();
