const path = require('path');
const multer = require('multer');
const { query } = require('../config/database');
const smartAudioService = require('../services/smartAudioService');
const { ensureBuiltInAudioAssets } = require('../utils/audioAssetBootstrap');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

const sfxUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, getUploadPath('sfx')),
    filename: (req, file, cb) => cb(null, generateUniqueFilename(file.originalname)),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
}).single('file');

/**
 * GET /api/sfx
 */
async function listSfx(req, res, next) {
  try {
    ensureBuiltInAudioAssets();
    const { category, search } = req.query;
    const conditions = ['(s.is_system = TRUE OR s.user_id = ?)'];
    const params = [req.user.id];

    if (category && category !== 'all') {
      conditions.push('s.category = ?');
      params.push(category);
    }
    if (search) {
      conditions.push('(s.title LIKE ? OR s.tags LIKE ? OR s.category LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const rows = await query(
      `SELECT s.*, l.license_type, l.commercial_use, l.attribution_required, l.attribution_text
       FROM sound_effect_assets s
       LEFT JOIN audio_licenses l ON l.id = s.license_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY s.is_system DESC, s.id DESC`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/sfx/upload
 */
async function uploadSfx(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Audio file is required' });
    }
    const { title, category = 'Transitions & cinematic effects', tags = '', duration = 2.0 } = req.body;
    const filePath = `/uploads/sfx/${req.file.filename}`;

    const result = await query(
      `INSERT INTO sound_effect_assets (user_id, title, category, duration, file_path, source, license_id, tags, is_system)
       VALUES (?, ?, ?, ?, ?, 'User Upload', 3, ?, FALSE)`,
      [req.user.id, (title || req.file.originalname).trim(), category, Number(duration) || 2.0, filePath, tags]
    );

    const rows = await query('SELECT * FROM sound_effect_assets WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/sfx/analyze/:movieId
 */
async function analyzeAndInsertSfx(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const result = await smartAudioService.analyzeAndRecommendSFX(movieId, req.user.id);
    res.json({
      success: true,
      data: result,
      message: `AI បានបន្ថែមបែបផែនសំឡេង ${result.insertedCount} ចំណុច`,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/sfx/:id
 */
async function deleteSfx(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM sound_effect_assets WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Custom SFX not found' });
    }
    deleteFile(path.join(getUploadPath('sfx'), path.basename(rows[0].file_path)));
    await query('DELETE FROM sound_effect_assets WHERE id = ?', [id]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  sfxUpload,
  listSfx,
  uploadSfx,
  analyzeAndInsertSfx,
  deleteSfx,
};
