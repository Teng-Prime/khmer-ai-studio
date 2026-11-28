const path = require('path');
const multer = require('multer');
const { query } = require('../config/database');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

const brandingUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, getUploadPath('branding')),
    filename: (req, file, cb) => cb(null, generateUniqueFilename(file.originalname)),
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
}).single('file');

const adUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, getUploadPath('ads')),
    filename: (req, file, cb) => cb(null, generateUniqueFilename(file.originalname)),
  }),
  limits: { fileSize: 500 * 1024 * 1024 },
}).single('file');

/**
 * GET /api/branding/movie/:movieId
 */
async function getBrandingForMovie(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const overlays = await query(
      'SELECT * FROM video_branding WHERE movie_id = ? AND user_id = ? ORDER BY id DESC',
      [movieId, req.user.id]
    );
    const ads = await query(
      'SELECT * FROM advertisement_clips WHERE movie_id = ? AND user_id = ? ORDER BY id DESC',
      [movieId, req.user.id]
    );
    res.json({ success: true, data: { overlays, ads } });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/branding/overlay
 */
async function createOverlay(req, res, next) {
  try {
    const {
      movie_id,
      type = 'logo',
      name = 'Studio Overlay',
      text_content = '',
      position_preset = 'top-right',
      pos_x = 85,
      pos_y = 8,
      scale = 1.0,
      opacity = 0.9,
      start_time = 0,
      end_time = 0,
      entrance_effect = 'fade',
      exit_effect = 'fade',
      config = {},
    } = req.body;

    if (!movie_id) {
      return res.status(400).json({ success: false, message: 'movie_id is required' });
    }

    const assetPath = req.file ? `/uploads/branding/${req.file.filename}` : null;
    const result = await query(
      `INSERT INTO video_branding (movie_id, user_id, type, name, asset_path, text_content, position_preset, pos_x, pos_y, scale, opacity, start_time, end_time, entrance_effect, exit_effect, config)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(movie_id),
        req.user.id,
        type,
        name,
        assetPath,
        text_content,
        position_preset,
        Number(pos_x),
        Number(pos_y),
        Number(scale),
        Number(opacity),
        Number(start_time),
        Number(end_time),
        entrance_effect,
        exit_effect,
        typeof config === 'string' ? config : JSON.stringify(config),
      ]
    );

    const rows = await query('SELECT * FROM video_branding WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/branding/overlay/:id
 */
async function updateOverlay(req, res, next) {
  try {
    const id = Number(req.params.id);
    const allowed = ['name', 'text_content', 'position_preset', 'pos_x', 'pos_y', 'scale', 'opacity', 'start_time', 'end_time', 'entrance_effect', 'exit_effect', 'is_enabled'];
    const updates = [];
    const params = [];

    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        updates.push(`${k} = ?`);
        params.push(req.body[k]);
      }
    }
    if (updates.length > 0) {
      params.push(id, req.user.id);
      await query(`UPDATE video_branding SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
    }

    const rows = await query('SELECT * FROM video_branding WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/branding/overlay/:id
 */
async function deleteOverlay(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM video_branding WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: 'Overlay not found' });
    if (rows[0].asset_path) deleteFile(path.join(getUploadPath('branding'), path.basename(rows[0].asset_path)));
    await query('DELETE FROM video_branding WHERE id = ?', [id]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/branding/ads
 */
async function createAdClip(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Advertisement video file is required' });
    }
    const {
      movie_id,
      title = 'Advertisement Clip',
      duration = 10,
      placement = 'start',
      insert_at = 0,
      transition_effect = 'fade',
      show_ad_label = true,
      ad_label_text = 'ពាណិជ្ជកម្ម / Ad',
    } = req.body;

    if (!movie_id) {
      return res.status(400).json({ success: false, message: 'movie_id is required' });
    }

    const filePath = `/uploads/ads/${req.file.filename}`;
    const result = await query(
      `INSERT INTO advertisement_clips (movie_id, user_id, title, file_path, mime_type, duration, placement, insert_at, transition_effect, show_ad_label, ad_label_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(movie_id),
        req.user.id,
        title,
        filePath,
        req.file.mimetype,
        Number(duration) || 10,
        placement,
        Number(insert_at) || 0,
        transition_effect,
        show_ad_label === 'false' || show_ad_label === false ? false : true,
        ad_label_text,
      ]
    );

    const rows = await query('SELECT * FROM advertisement_clips WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/branding/ads/:id
 */
async function deleteAdClip(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM advertisement_clips WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: 'Ad clip not found' });
    if (rows[0].file_path) deleteFile(path.join(getUploadPath('ads'), path.basename(rows[0].file_path)));
    await query('DELETE FROM advertisement_clips WHERE id = ?', [id]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  brandingUpload,
  adUpload,
  getBrandingForMovie,
  createOverlay,
  updateOverlay,
  deleteOverlay,
  createAdClip,
  deleteAdClip,
};
