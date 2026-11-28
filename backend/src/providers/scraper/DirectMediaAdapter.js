const path = require('path');
const { BaseAdapter } = require('./BaseAdapter');

const DIRECT_EXT_MAP = {
  '.mp4': 'mp4',
  '.webm': 'webm',
  '.mov': 'mov',
  '.m3u8': 'hls',
  '.mpd': 'dash',
};

function resolutionToLabel(width = 0, height = 0) {
  const h = Number(height) || 0;
  const w = Number(width) || 0;
  if (h >= 2160 || w >= 3840) return '4K';
  if (h >= 1440 || w >= 2560) return '2K';
  if (h >= 1080 || w >= 1920) return '1080p';
  if (h >= 720 || w >= 1280) return '720p';
  if (h >= 480) return '480p';
  if (h >= 360) return '360p';
  return 'auto';
}

/**
 * Parse an HLS (.m3u8) master playlist into selectable quality variants.
 * Detects #EXT-X-KEY / SAMPLE-AES / Widevine / FairPlay encryption.
 */
async function parseHlsMasterPlaylist(m3u8Url, headers = {}) {
  const res = await fetch(m3u8Url, { headers, signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    return { qualities: [], isDrm: false, statusNote: `HTTP ${res.status}` };
  }
  const text = await res.text();
  const isDrm = /METHOD=(SAMPLE-AES|SAMPLE-AES-CTR|SAMPLE-AES-CBC)|com\.apple\.streamingkeydelivery|widevine|playready/i.test(text);

  const lines = text.split(/\r?\n/);
  const qualities = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      const resMatch = line.match(/RESOLUTION=(\d+)x(\d+)/i);
      const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
      const nextLine = (lines[i + 1] || '').trim();
      if (nextLine && !nextLine.startsWith('#')) {
        let variantUrl = nextLine;
        try {
          variantUrl = new URL(nextLine, m3u8Url).toString();
        } catch (_) {
          // keep as-is
        }
        const width = resMatch ? Number(resMatch[1]) : 0;
        const height = resMatch ? Number(resMatch[2]) : 0;
        qualities.push({
          label: resolutionToLabel(width, height),
          width,
          height,
          bandwidth: bwMatch ? Number(bwMatch[1]) : 0,
          url: variantUrl,
          format: 'hls',
        });
      }
    }
  }

  // Deduplicate by label, keeping highest bandwidth
  const byLabel = new Map();
  for (const q of qualities) {
    const prev = byLabel.get(q.label);
    if (!prev || q.bandwidth > prev.bandwidth) {
      byLabel.set(q.label, q);
    }
  }

  return {
    qualities: Array.from(byLabel.values()),
    isDrm,
    statusNote: isDrm ? 'DRM/Encrypted HLS stream detected — cannot download' : null,
  };
}

class DirectMediaAdapter extends BaseAdapter {
  constructor() {
    super({
      name: 'direct_media',
      displayName: 'Direct Media Stream Adapter',
      domains: ['*'],
      detectionMethods: ['url_extension', 'http_head', 'hls_m3u8_parser'],
      downloadCapabilities: { mp4: true, webm: true, mov: true, hls: true, dash: false },
      requiresAuth: false,
    });
  }

  canHandle(targetUrl) {
    try {
      const pathname = new URL(targetUrl).pathname.toLowerCase();
      return Object.keys(DIRECT_EXT_MAP).some((ext) => pathname.endsWith(ext));
    } catch (_) {
      return false;
    }
  }

  async extract({ url, headers = {}, log = () => {} }) {
    const parsed = new URL(url);
    const ext = path.extname(parsed.pathname).toLowerCase();
    const format = DIRECT_EXT_MAP[ext] || 'unknown';
    const title = path.basename(parsed.pathname).replace(/\.\w+$/, '').replace(/[_-]+/g, ' ') || 'Direct Video';

    log(`Direct media URL detected (${format.toUpperCase()}). Probing headers...`);

    let fileSize = 0;
    let isDownloadable = format !== 'dash';
    let isDrm = false;
    let statusNote = format === 'dash' ? 'DASH (.mpd) manifest detected; direct MP4 download not supported' : null;
    let qualities = [{ label: 'auto', width: 0, height: 0, url, format }];

    try {
      const headRes = await fetch(url, { method: 'HEAD', headers, signal: AbortSignal.timeout(8000) });
      fileSize = Number(headRes.headers.get('content-length') || 0);
      if (headRes.status === 401 || headRes.status === 403) {
        isDownloadable = false;
        statusNote = `Access restricted (HTTP ${headRes.status})`;
      }
    } catch (_) {
      // HEAD might be blocked while GET works
    }

    if (format === 'hls') {
      log('Parsing HLS (.m3u8) master playlist for quality variants...');
      const hls = await parseHlsMasterPlaylist(url, headers);
      if (hls.qualities.length > 0) {
        qualities = hls.qualities;
      }
      if (hls.isDrm) {
        isDrm = true;
        isDownloadable = false;
        statusNote = hls.statusNote;
      }
    }

    return {
      videos: [
        {
          title,
          description: `Direct ${format.toUpperCase()} media stream from ${parsed.hostname}`,
          thumbnailUrl: null,
          sourceUrl: url,
          format,
          quality: qualities[0]?.label || 'auto',
          width: qualities[0]?.width || 0,
          height: qualities[0]?.height || 0,
          duration: 0,
          fileSize,
          isDrm,
          isDownloadable,
          statusNote,
          qualities,
        },
      ],
      drmDetected: isDrm,
      blockedReason: null,
    };
  }
}

module.exports = {
  DirectMediaAdapter,
  directMediaAdapter: new DirectMediaAdapter(),
  parseHlsMasterPlaylist,
  resolutionToLabel,
};
