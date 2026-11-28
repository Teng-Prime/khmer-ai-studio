const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const movieImportService = require('../services/movieImportService');
const directUrlConnector = require('../providers/sources/DirectUrlConnector');
const { startOneClickDubbing } = require('../jobs/oneClickPipelineJob');
const { getUploadPath, deleteFile } = require('../utils/fileUtils');

/**
 * GET /api/library
 */
async function getLibrary(req, res, next) {
  try {
    const { folder, search, language, status } = req.query;
    const conditions = ['ml.user_id = ?'];
    const params = [req.user.id];

    if (folder && folder !== 'all') {
      conditions.push('ml.folder_name = ?');
      params.push(folder);
    }
    if (language && language !== 'all') {
      conditions.push('ml.original_language = ?');
      params.push(language);
    }
    if (status && status !== 'all') {
      conditions.push('ml.processing_status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(ml.title LIKE ? OR ml.source_website LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const items = await query(
      `SELECT ml.*, m.file_size, m.resolution, sa.attribution_text
       FROM movie_library ml
       LEFT JOIN movies m ON m.id = ml.movie_id
       LEFT JOIN source_attributions sa ON sa.library_id = ml.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ml.import_date DESC`,
      params
    );

    const folderRows = await query(
      'SELECT DISTINCT folder_name FROM movie_library WHERE user_id = ? ORDER BY folder_name ASC',
      [req.user.id]
    );

    res.json({
      success: true,
      data: items,
      folders: folderRows.map((r) => r.folder_name).filter(Boolean),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/library/storage
 */
async function getStorageUsage(req, res, next) {
  try {
    const rows = await query(
      `SELECT COUNT(ml.id) AS total_movies,
              COALESCE(SUM(m.file_size), 0) AS used_bytes
       FROM movie_library ml
       LEFT JOIN movies m ON m.id = ml.movie_id
       WHERE ml.user_id = ?`,
      [req.user.id]
    );
    const usedBytes = Number(rows[0]?.used_bytes || 0);
    const maxBytes = Number(process.env.MAX_STORAGE_BYTES || 50 * 1024 * 1024 * 1024); // 50 GB default quota

    res.json({
      success: true,
      data: {
        totalMovies: Number(rows[0]?.total_movies || 0),
        usedBytes,
        maxBytes,
        usedPercent: Math.min(100, Math.round((usedBytes / maxBytes) * 100)),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/library/import
 */
async function importFromDiscovery(req, res, next) {
  try {
    const item = await movieImportService.importMovie(req.user.id, req.body);
    res.status(201).json({
      success: true,
      data: item,
      message: 'នាំចូលភាពយន្តជោគជ័យ (Movie imported successfully)',
    });
  } catch (err) {
    if (err.statusCode === 403) {
      return res.status(403).json({
        success: false,
        message: err.message,
        officialViewingUrl: err.officialViewingUrl,
      });
    }
    next(err);
  }
}

/**
 * POST /api/library/import-url/inspect
 */
async function inspectUrl(req, res) {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }
    const meta = await directUrlConnector.getMetadata(url);
    res.json({ success: true, data: meta });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

/**
 * POST /api/library/import-url
 */
async function importByUrl(req, res, next) {
  try {
    const { url, title, folderName = 'General', originalLanguage = 'en' } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    const item = await movieImportService.importMovie(req.user.id, {
      sourceName: 'direct_url',
      url,
      title,
      folderName,
      originalLanguage,
    });

    res.status(201).json({
      success: true,
      data: item,
      message: 'នាំចូលភាពយន្តតាម URL ជោគជ័យ',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/library/:id
 */
async function updateLibraryItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM movie_library WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Library item not found' });
    }

    const { folder_name, title } = req.body;
    const updates = [];
    const params = [];
    if (folder_name !== undefined) { updates.push('folder_name = ?'); params.push(folder_name.trim() || 'General'); }
    if (title !== undefined) { updates.push('title = ?'); params.push(title.trim()); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE movie_library SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const updated = await query('SELECT * FROM movie_library WHERE id = ? LIMIT 1', [id]);
    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/library/:id
 */
async function deleteLibraryItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM movie_library WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Library item not found' });
    }

    const item = rows[0];
    if (item.imported_file_location) {
      const filename = path.basename(item.imported_file_location);
      deleteFile(path.join(getUploadPath('movies'), filename));
    }

    await query('DELETE FROM movie_library WHERE id = ?', [id]);
    res.json({ success: true, message: 'លុបភាពយន្តចេញពីបណ្ណាល័យជោគជ័យ' });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/library/:id/start-khmer-dubbing
 */
async function startKhmerDubbing(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM movie_library WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Library item not found' });
    }

    const result = await startOneClickDubbing(rows[0], req.user.id, req.body || {});
    res.status(202).json({
      success: true,
      data: result,
      message: 'បានចាប់ផ្ដើមដំណើរការបកប្រែ និងបញ្ចូលសំឡេងខ្មែរដោយស្វ័យប្រវត្តិ',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/library/:id/pipeline/:action (pause | resume | cancel | retry)
 */
async function controlPipeline(req, res, next) {
  try {
    const id = Number(req.params.id);
    const action = (req.params.action || '').toLowerCase();
    const rows = await query('SELECT * FROM movie_library WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Library item not found' });
    }

    if (action === 'pause') {
      await query('UPDATE movie_library SET pipeline_paused = TRUE WHERE id = ?', [id]);
      return res.json({ success: true, status: 'paused' });
    }
    if (action === 'resume') {
      await query('UPDATE movie_library SET pipeline_paused = FALSE WHERE id = ?', [id]);
      return res.json({ success: true, status: 'resumed' });
    }
    if (action === 'cancel') {
      await query("UPDATE movie_library SET pipeline_cancelled = TRUE, processing_status = 'failed', error_message = 'Cancelled by user' WHERE id = ?", [id]);
      return res.json({ success: true, status: 'cancelled' });
    }
    if (action === 'retry') {
      const result = await startOneClickDubbing(rows[0], req.user.id, req.body || {});
      return res.status(202).json({ success: true, data: result, status: 'retrying' });
    }

    return res.status(400).json({ success: false, message: `Invalid pipeline action: ${action}` });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getLibrary,
  getStorageUsage,
  importFromDiscovery,
  inspectUrl,
  importByUrl,
  updateLibraryItem,
  deleteLibraryItem,
  startKhmerDubbing,
  controlPipeline,
};
