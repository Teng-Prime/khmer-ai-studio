const dns = require('dns').promises;
const net = require('net');
const path = require('path');
const { BaseSourceConnector } = require('./BaseSourceConnector');

const ALLOWED_EXTENSIONS = ['.mp4', '.mov', '.mkv', '.webm'];
const ALLOWED_MIME_PREFIXES = ['video/mp4', 'video/quicktime', 'video/x-matroska', 'video/webm', 'application/octet-stream'];

function isPrivateOrLocalIp(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip === '127.0.0.1' || ip === '0.0.0.0') return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  return false;
}

class DirectUrlConnector extends BaseSourceConnector {
  constructor() {
    super('direct_url', {
      displayName: 'Direct Authorized Video URL',
      baseUrl: 'https://',
      sourceType: 'direct_url',
      permitsImport: true,
    });
  }

  async search() {
    return [];
  }

  /**
   * Validate direct video URL with SSRF protection and HEAD request.
   * Never bypasses DRM, paywalls, login restrictions, or CAPTCHAs.
   * @param {string} rawUrl
   * @returns {Promise<object>}
   */
  async getMetadata(rawUrl) {
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch (_) {
      throw new Error('Invalid URL format');
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Only http:// and https:// URLs are supported');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname.endsWith('.local')) {
      throw new Error('Blocked local/private hostname (SSRF protection)');
    }

    if (net.isIP(hostname)) {
      if (isPrivateOrLocalIp(hostname)) {
        throw new Error('Blocked private IP address (SSRF protection)');
      }
    } else {
      const addresses = await dns.lookup(hostname, { all: true });
      for (const addr of addresses) {
        if (isPrivateOrLocalIp(addr.address)) {
          throw new Error('URL resolves to a blocked private IP address (SSRF protection)');
        }
      }
    }

    const headRes = await fetch(parsed.toString(), {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });

    if (headRes.status === 401 || headRes.status === 403) {
      throw new Error('This URL requires authentication or is access-restricted. Unauthorized/protected content cannot be imported.');
    }

    if (!headRes.ok) {
      throw new Error(`URL returned HTTP ${headRes.status}. Ensure it is a direct, publicly accessible video link.`);
    }

    const contentType = (headRes.headers.get('content-type') || '').toLowerCase();
    const contentLength = Number(headRes.headers.get('content-length') || 0);
    const ext = path.extname(parsed.pathname).toLowerCase();

    const validExt = ALLOWED_EXTENSIONS.includes(ext);
    const validMime = ALLOWED_MIME_PREFIXES.some((m) => contentType.startsWith(m));

    if (!validExt && !validMime) {
      throw new Error(
        `Unsupported media type (${contentType || ext || 'unknown'}). Direct URL must point to MP4, MOV, MKV, or WEBM.`
      );
    }

    const filename = path.basename(parsed.pathname) || `direct_video${ext || '.mp4'}`;
    return {
      externalId: parsed.toString(),
      sourceName: this.name,
      sourceWebsite: parsed.hostname,
      originalMovieUrl: parsed.toString(),
      officialViewingUrl: parsed.toString(),
      title: filename.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '),
      description: `Direct authorized video from ${parsed.hostname}`,
      posterUrl: null,
      duration: null,
      licenseInfo: 'User-Verified Authorized Direct URL',
      importPermissionStatus: 'authorized',
      permitsImport: true,
      downloadUrl: parsed.toString(),
      availableFormats: [ext ? ext.replace('.', '').toUpperCase() : 'MP4'],
      contentType,
      fileSize: contentLength,
      attributionText: `Direct URL source: ${parsed.toString()}`,
    };
  }

  async testConnection() {
    return {
      ok: true,
      message: 'Direct URL validator ready (SSRF protection active, MP4/MOV/MKV/WEBM supported)',
    };
  }
}

module.exports = new DirectUrlConnector();
