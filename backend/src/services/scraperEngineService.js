const dns = require('dns').promises;
const net = require('net');
const { query } = require('../config/database');
const { decrypt } = require('../utils/encryption');
const adapterRegistry = require('../providers/scraper/AdapterRegistry');
const wsManager = require('./wsManager');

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

async function validateSafeUrl(rawUrl) {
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
    throw new Error('Blocked local hostname (SSRF protection)');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrLocalIp(hostname)) {
      throw new Error('Blocked private IP address (SSRF protection)');
    }
  } else {
    const addrs = await dns.lookup(hostname, { all: true });
    for (const addr of addrs) {
      if (isPrivateOrLocalIp(addr.address)) {
        throw new Error('Target resolves to a blocked private IP address (SSRF protection)');
      }
    }
  }
  return parsed;
}

class ScraperEngineService {
  /**
   * Load optional encrypted cookies/headers for the target domain.
   */
  async loadSessionHeaders(userId, hostname) {
    const headers = {};
    try {
      const rows = await query(
        'SELECT domain, cookies_encrypted, headers_encrypted FROM scraper_sessions WHERE user_id = ? AND is_active = TRUE',
        [userId]
      );
      const match = rows.find((r) => hostname === r.domain || hostname.endsWith(`.${r.domain}`));
      if (match) {
        if (match.cookies_encrypted) {
          const cookieStr = decrypt(match.cookies_encrypted);
          if (cookieStr) headers.Cookie = cookieStr;
        }
        if (match.headers_encrypted) {
          const hdrStr = decrypt(match.headers_encrypted);
          if (hdrStr) {
            try {
              Object.assign(headers, JSON.parse(hdrStr));
            } catch (_) {
              // ignore non-JSON headers
            }
          }
        }
      }
    } catch (_) {
      // ignore if sessions table unavailable
    }
    return headers;
  }

  /**
   * Run extraction on a target URL, persist scraper_extractions & scraper_videos, and emit WS logs.
   */
  async extractFromUrl(userId, { url, useBrowser = false, followPagination = false, maxPages = 3 }) {
    const parsed = await validateSafeUrl(url);
    const adapter = adapterRegistry.resolve(parsed.toString());

    const extRes = await query(
      `INSERT INTO scraper_extractions (user_id, target_url, adapter_name, status, logs)
       VALUES (?, ?, ?, 'scanning', ?)`,
      [userId, parsed.toString(), adapter.name, JSON.stringify([])]
    );
    const extractionId = extRes.insertId;
    const logs = [];

    const log = (message) => {
      const entry = { time: new Date().toISOString(), message };
      logs.push(entry);
      wsManager.broadcast('scan_log', { extractionId, url: parsed.toString(), ...entry });
    };

    try {
      log(`Selected adapter: ${adapter.displayName}`);
      const sessionHeaders = await this.loadSessionHeaders(userId, parsed.hostname.toLowerCase());
      if (Object.keys(sessionHeaders).length > 0) {
        log(`Loaded encrypted session credentials for ${parsed.hostname}`);
      }

      const result = await adapter.extract({
        url: parsed.toString(),
        headers: sessionHeaders,
        useBrowser: Boolean(useBrowser),
        followPagination: Boolean(followPagination),
        maxPages: Number(maxPages) || 3,
        log,
      });

      if (result.blockedReason) {
        log(`Blocked: ${result.blockedReason}`);
        await query(
          "UPDATE scraper_extractions SET status = 'blocked', error_message = ?, drm_detected = ?, logs = ?, completed_at = NOW() WHERE id = ?",
          [result.blockedReason, Boolean(result.drmDetected), JSON.stringify(logs), extractionId]
        );
        wsManager.broadcast('scan_complete', { extractionId, status: 'blocked', detectedCount: 0, error: result.blockedReason });
        return this.getExtractionById(extractionId, userId);
      }

      // Check duplicates against existing scraper_videos for this user
      const existingRows = await query('SELECT source_url FROM scraper_videos WHERE user_id = ?', [userId]);
      const existingUrls = new Set(existingRows.map((r) => r.source_url));

      const insertedVideos = [];
      for (const v of result.videos) {
        const isDuplicate = existingUrls.has(v.sourceUrl);
        existingUrls.add(v.sourceUrl);

        let fileSize = Number(v.fileSize || 0);
        let statusNote = v.statusNote || null;

        if (!fileSize && v.isDownloadable && v.format !== 'hls') {
          try {
            const head = await fetch(v.sourceUrl, { method: 'HEAD', headers: sessionHeaders, signal: AbortSignal.timeout(5000) });
            fileSize = Number(head.headers.get('content-length') || 0);
            if (!head.ok && head.status !== 405) {
              statusNote = `Link check HTTP ${head.status}`;
            }
          } catch (_) {
            // ignore HEAD timeout
          }
        }

        const vidRes = await query(
          `INSERT INTO scraper_videos
           (extraction_id, user_id, title, description, thumbnail_url, source_url, format, quality, width, height, duration, file_size, is_drm, is_downloadable, is_duplicate, status_note, qualities)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            extractionId,
            userId,
            v.title || 'Untitled Video',
            v.description || '',
            v.thumbnailUrl || null,
            v.sourceUrl,
            ['mp4', 'webm', 'mov', 'hls', 'dash'].includes(v.format) ? v.format : 'unknown',
            v.quality || 'auto',
            Number(v.width || 0),
            Number(v.height || 0),
            Number(v.duration || 0),
            fileSize,
            Boolean(v.isDrm),
            Boolean(v.isDownloadable),
            Boolean(isDuplicate),
            statusNote,
            JSON.stringify(v.qualities || []),
          ]
        );
        const vidRows = await query('SELECT * FROM scraper_videos WHERE id = ? LIMIT 1', [vidRes.insertId]);
        if (vidRows[0]) insertedVideos.push(vidRows[0]);
      }

      log(`Extraction completed: ${insertedVideos.length} video(s) detected.`);
      await query(
        "UPDATE scraper_extractions SET status = 'completed', detected_count = ?, drm_detected = ?, logs = ?, completed_at = NOW() WHERE id = ?",
        [insertedVideos.length, Boolean(result.drmDetected), JSON.stringify(logs), extractionId]
      );

      wsManager.broadcast('scan_complete', {
        extractionId,
        status: 'completed',
        detectedCount: insertedVideos.length,
        drmDetected: Boolean(result.drmDetected),
      });

      return this.getExtractionById(extractionId, userId);
    } catch (err) {
      log(`Extraction failed: ${err.message}`);
      await query(
        "UPDATE scraper_extractions SET status = 'failed', error_message = ?, logs = ?, completed_at = NOW() WHERE id = ?",
        [err.message, JSON.stringify(logs), extractionId]
      );
      wsManager.broadcast('scan_complete', { extractionId, status: 'failed', error: err.message });
      return this.getExtractionById(extractionId, userId);
    }
  }

  async getExtractionById(extractionId, userId) {
    const rows = await query('SELECT * FROM scraper_extractions WHERE id = ? AND user_id = ? LIMIT 1', [extractionId, userId]);
    if (!rows[0]) return null;
    const videos = await query('SELECT * FROM scraper_videos WHERE extraction_id = ? ORDER BY id ASC', [extractionId]);
    return { ...rows[0], videos };
  }
}

module.exports = new ScraperEngineService();
