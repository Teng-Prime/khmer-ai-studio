const fs = require('fs');
const path = require('path');
const os = require('os');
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

/**
 * POST /api/library/upload
 * Upload a local video file from PC directly into Movie Library + create Project & Movie.
 */
async function uploadLocalMovie(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No video file uploaded' });
    }

    const {
      title,
      folderName = 'Local Videos',
      originalLanguage = 'auto',
    } = req.body;

    const baseTitle =
      (title && title.trim()) ||
      path.basename(req.file.originalname, path.extname(req.file.originalname)) ||
      'Untitled Movie';

    const projRes = await query(
      `INSERT INTO projects (user_id, name, description, status, source_language)
       VALUES (?, ?, ?, 'draft', ?)`,
      [req.user.id, baseTitle, 'Imported from local PC file', originalLanguage === 'auto' ? null : originalLanguage]
    );
    const projectId = projRes.insertId;

    const movieRes = await query(
      `INSERT INTO movies (project_id, original_filename, stored_filename, file_size, mime_type, status)
       VALUES (?, ?, ?, ?, ?, 'uploaded')`,
      [
        projectId,
        req.file.originalname,
        req.file.filename,
        req.file.size || 0,
        req.file.mimetype || 'video/mp4',
      ]
    );
    const movieId = movieRes.insertId;

    const fileRelPath = `uploads/movies/${req.file.filename}`;
    const libRes = await query(
      `INSERT INTO movie_library
       (user_id, project_id, movie_id, title, source_website, original_movie_url, original_language, license_info, import_permission_status, imported_file_location, folder_name, processing_status, progress)
       VALUES (?, ?, ?, ?, 'local_pc', ?, ?, 'Local User File', 'authorized', ?, ?, 'imported', 0)`,
      [
        req.user.id,
        projectId,
        movieId,
        baseTitle,
        req.file.originalname,
        originalLanguage || 'auto',
        fileRelPath,
        folderName.trim() || 'Local Videos',
      ]
    );

    const rows = await query('SELECT * FROM movie_library WHERE id = ? LIMIT 1', [libRes.insertId]);
    res.status(201).json({
      success: true,
      data: rows[0],
      projectId,
      movieId,
    });
  } catch (err) {
    next(err);
  }
}

const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.mov', '.webm']);

function resolveLocalPath(inputPath) {
  const raw = String(inputPath || '~/Movies').trim();
  if (raw.startsWith('~/') || raw === '~') {
    return path.join(os.homedir(), raw.slice(1));
  }
  return path.resolve(raw);
}

/**
 * POST /api/library/local-folder/scan
 * List video files directly from a local PC folder without storing in database.
 */
async function scanLocalFolder(req, res, next) {
  try {
    const targetDir = resolveLocalPath(req.body?.folderPath || '~/Movies');
    if (!fs.existsSync(targetDir)) {
      return res.status(404).json({
        success: false,
        message: `Folder not found: ${targetDir}`,
      });
    }
    const stat = fs.statSync(targetDir);
    if (!stat.isDirectory()) {
      return res.status(400).json({
        success: false,
        message: `Not a folder: ${targetDir}`,
      });
    }

    const videos = [];
    const entries = fs.readdirSync(targetDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(targetDir, entry.name);
      if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (VIDEO_EXTS.has(ext)) {
          const fStat = fs.statSync(fullPath);
          videos.push({
            name: entry.name,
            path: fullPath,
            ext: ext.slice(1),
            size: fStat.size,
            modifiedAt: fStat.mtime,
          });
        }
      }
    }

    videos.sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));
    res.json({
      success: true,
      folderPath: targetDir,
      data: videos,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/library/local-stream?path=...
 * Stream a local PC video file with HTTP Range support.
 */
async function streamLocalVideo(req, res, next) {
  try {
    const filePath = resolveLocalPath(req.query?.path || '');
    const ext = path.extname(filePath).toLowerCase();
    if (!VIDEO_EXTS.has(ext) || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Video file not found' });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const mimeMap = {
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
      '.mkv': 'video/x-matroska',
    };
    const contentType = mimeMap[ext] || 'video/mp4';
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/library/local-folder/use
 * Link a local PC video (symlink into uploads/movies without copying) and start project.
 */
async function useLocalFolderVideo(req, res, next) {
  try {
    const filePath = resolveLocalPath(req.body?.filePath || '');
    const ext = path.extname(filePath).toLowerCase();
    if (!VIDEO_EXTS.has(ext) || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Local video file not found' });
    }

    const stat = fs.statSync(filePath);
    const originalFilename = path.basename(filePath);
    const title = (req.body?.title && req.body.title.trim()) || path.basename(filePath, ext);
    const originalLanguage = req.body?.originalLanguage || 'auto';
    const folderName = path.dirname(filePath);

    const moviesDir = getUploadPath('movies');
    if (!fs.existsSync(moviesDir)) fs.mkdirSync(moviesDir, { recursive: true });
    const storedFilename = `local-${Date.now()}-${originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const linkPath = path.join(moviesDir, storedFilename);
    fs.symlinkSync(filePath, linkPath);

    const projRes = await query(
      `INSERT INTO projects (user_id, name, description, status, source_language)
       VALUES (?, ?, ?, 'draft', ?)`,
      [req.user.id, title, `Local folder: ${folderName}`, originalLanguage === 'auto' ? null : originalLanguage]
    );
    const projectId = projRes.insertId;

    const movieRes = await query(
      `INSERT INTO movies (project_id, original_filename, stored_filename, file_size, mime_type, status)
       VALUES (?, ?, ?, ?, 'video/mp4', 'uploaded')`,
      [projectId, originalFilename, storedFilename, stat.size]
    );
    const movieId = movieRes.insertId;

    const libRes = await query(
      `INSERT INTO movie_library
       (user_id, project_id, movie_id, title, source_website, original_movie_url, original_language, license_info, import_permission_status, imported_file_location, folder_name, processing_status, progress)
       VALUES (?, ?, ?, ?, 'local_folder', ?, ?, 'Local PC Folder', 'authorized', ?, ?, 'imported', 0)`,
      [req.user.id, projectId, movieId, title, filePath, originalLanguage, filePath, path.basename(folderName) || 'Local Folder']
    );

    const rows = await query('SELECT * FROM movie_library WHERE id = ? LIMIT 1', [libRes.insertId]);
    res.status(201).json({
      success: true,
      data: rows[0],
      projectId,
      movieId,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getLibrary,
  getStorageUsage,
  scanLocalFolder,
  streamLocalVideo,
  useLocalFolderVideo,
  uploadLocalMovie,
  importFromDiscovery,
  inspectUrl,
  importByUrl,
  updateLibraryItem,
  deleteLibraryItem,
  startKhmerDubbing,
  controlPipeline,
};
