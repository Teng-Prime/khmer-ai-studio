const fs = require('fs');
const { query } = require('../config/database');
const { encrypt } = require('../utils/encryption');
const { deleteFile } = require('../utils/fileUtils');
const scraperEngineService = require('../services/scraperEngineService');
const videoDownloadManager = require('../services/videoDownloadManager');
const adapterRegistry = require('../providers/scraper/AdapterRegistry');

/**
 * POST /api/scraper/extract
 */
async function extractVideos(req, res, next) {
  try {
    const { url, useBrowser = false, followPagination = false, maxPages = 3 } = req.body;
    if (!url || !String(url).trim()) {
      return res.status(400).json({ success: false, message: 'Target URL is required' });
    }

    const extraction = await scraperEngineService.extractFromUrl(req.user.id, {
      url: String(url).trim(),
      useBrowser,
      followPagination,
      maxPages,
    });

    res.json({ success: true, data: extraction });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

/**
 * GET /api/scraper/extractions
 */
async function listExtractions(req, res, next) {
  try {
    const rows = await query(
      'SELECT * FROM scraper_extractions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );
    const videos = await query(
      'SELECT * FROM scraper_videos WHERE user_id = ? ORDER BY created_at DESC LIMIT 200',
      [req.user.id]
    );

    const byExtraction = new Map();
    for (const v of videos) {
      if (!byExtraction.has(v.extraction_id)) byExtraction.set(v.extraction_id, []);
      byExtraction.get(v.extraction_id).push(v);
    }

    const data = rows.map((r) => ({
      ...r,
      videos: byExtraction.get(r.id) || [],
    }));

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/scraper/extractions/:id
 */
async function getExtraction(req, res, next) {
  try {
    const extraction = await scraperEngineService.getExtractionById(Number(req.params.id), req.user.id);
    if (!extraction) return res.status(404).json({ success: false, message: 'Extraction not found' });
    res.json({ success: true, data: extraction });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/scraper/downloads
 */
async function startDownload(req, res, next) {
  try {
    const { videoId, sourceUrl, quality = 'auto', format = 'mp4', folderName = 'General', filename } = req.body;
    const dl = await videoDownloadManager.enqueueDownload(req.user.id, {
      videoId,
      sourceUrl,
      quality,
      format,
      folderName,
      filename,
    });
    res.status(202).json({ success: true, data: dl });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

/**
 * GET /api/scraper/downloads
 */
async function listDownloads(req, res, next) {
  try {
    const downloads = await query(
      'SELECT * FROM scraper_downloads WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
      [req.user.id]
    );

    const extStats = await query(
      'SELECT COUNT(*) AS total_scanned, COALESCE(SUM(detected_count), 0) AS total_detected FROM scraper_extractions WHERE user_id = ?',
      [req.user.id]
    );

    const totalDownloads = downloads.length;
    const completedCount = downloads.filter((d) => d.status === 'completed').length;
    const activeCount = downloads.filter((d) => ['queued', 'downloading', 'converting'].includes(d.status)).length;
    const totalBytes = downloads.reduce((sum, d) => sum + Number(d.bytes_downloaded || 0), 0);

    res.json({
      success: true,
      data: downloads,
      stats: {
        totalScanned: Number(extStats[0]?.total_scanned || 0),
        videosDetected: Number(extStats[0]?.total_detected || 0),
        totalDownloads,
        completedCount,
        activeCount,
        totalBytes,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/scraper/downloads/:id/:action
 */
async function controlDownload(req, res) {
  try {
    const result = await videoDownloadManager.controlDownload(
      Number(req.params.id),
      req.user.id,
      String(req.params.action || '').toLowerCase()
    );
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

/**
 * GET /api/scraper/downloads/:id/file
 */
async function downloadFile(req, res, next) {
  try {
    const rows = await query(
      'SELECT * FROM scraper_downloads WHERE id = ? AND user_id = ? LIMIT 1',
      [Number(req.params.id), req.user.id]
    );
    const dl = rows[0];
    if (!dl) return res.status(404).json({ success: false, message: 'Download not found' });
    if (dl.status !== 'completed' || !dl.output_path || !fs.existsSync(dl.output_path)) {
      return res.status(400).json({ success: false, message: 'Downloaded file is not ready' });
    }
    return res.download(dl.output_path, dl.filename);
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/scraper/downloads/:id
 */
async function deleteDownload(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM scraper_downloads WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: 'Download not found' });
    if (rows[0].output_path) deleteFile(rows[0].output_path);
    await query('DELETE FROM scraper_downloads WHERE id = ?', [id]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/scraper/adapters
 */
async function listAdapters(req, res, next) {
  try {
    let dbAdapters = [];
    try {
      dbAdapters = await query('SELECT * FROM scraper_adapters ORDER BY id ASC');
    } catch (_) {
      // fallback to in-memory registry
    }
    const registryList = adapterRegistry.listAdapters();
    res.json({
      success: true,
      data: dbAdapters.length > 0 ? dbAdapters : registryList,
      registry: registryList,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/scraper/sessions (NEVER expose raw cookies/headers!)
 */
async function listSessions(req, res, next) {
  try {
    const rows = await query(
      `SELECT id, domain, label,
              (cookies_encrypted IS NOT NULL AND cookies_encrypted != '') AS has_cookies,
              (headers_encrypted IS NOT NULL AND headers_encrypted != '') AS has_headers,
              is_active, created_at, updated_at
       FROM scraper_sessions
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/scraper/sessions
 */
async function saveSession(req, res, next) {
  try {
    const { domain, label = 'Authorized Session', cookies = '', headers = '' } = req.body;
    if (!domain || !String(domain).trim()) {
      return res.status(400).json({ success: false, message: 'domain is required' });
    }
    const cleanDomain = String(domain).trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    const cookiesEnc = cookies ? encrypt(String(cookies).trim()) : null;
    const headersEnc = headers
      ? encrypt(typeof headers === 'string' ? headers.trim() : JSON.stringify(headers))
      : null;

    const result = await query(
      `INSERT INTO scraper_sessions (user_id, domain, label, cookies_encrypted, headers_encrypted, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [req.user.id, cleanDomain, label, cookiesEnc, headersEnc]
    );

    res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        domain: cleanDomain,
        label,
        has_cookies: Boolean(cookiesEnc),
        has_headers: Boolean(headersEnc),
        is_active: true,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/scraper/sessions/:id
 */
async function deleteSession(req, res, next) {
  try {
    const id = Number(req.params.id);
    const resDel = await query('DELETE FROM scraper_sessions WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (resDel.affectedRows === 0) return res.status(404).json({ success: false, message: 'Session not found' });
    res.json({ success: true, message: 'Session deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  extractVideos,
  listExtractions,
  getExtraction,
  startDownload,
  listDownloads,
  controlDownload,
  downloadFile,
  deleteDownload,
  listAdapters,
  listSessions,
  saveSession,
  deleteSession,
};
