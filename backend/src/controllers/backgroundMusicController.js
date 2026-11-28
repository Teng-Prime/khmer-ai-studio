const path = require('path');
const multer = require('multer');
const { query } = require('../config/database');
const smartAudioService = require('../services/smartAudioService');
const { ensureBuiltInAudioAssets } = require('../utils/audioAssetBootstrap');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

const musicUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, getUploadPath('music')),
    filename: (req, file, cb) => cb(null, generateUniqueFilename(file.originalname)),
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
}).single('file');

/**
 * GET /api/music
 */
async function listMusic(req, res, next) {
  try {
    ensureBuiltInAudioAssets();
    const { category, search, commercialUse, attributionRequired } = req.query;
    const conditions = ['(m.user_id IS NULL OR m.user_id = ?)'];
    const params = [req.user.id];

    if (category && category !== 'all') {
      conditions.push('m.category = ?');
      params.push(category);
    }
    if (search) {
      conditions.push('(m.title LIKE ? OR m.mood LIKE ? OR m.category LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (commercialUse === 'true') {
      conditions.push('l.commercial_use = TRUE');
    }
    if (attributionRequired === 'false') {
      conditions.push('l.attribution_required = FALSE');
    } else if (attributionRequired === 'true') {
      conditions.push('l.attribution_required = TRUE');
    }

    const rows = await query(
      `SELECT m.*, l.license_type, l.commercial_use, l.attribution_required, l.attribution_text, l.verified
       FROM background_music_assets m
       LEFT JOIN audio_licenses l ON l.id = m.license_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY m.is_ai_generated DESC, m.id DESC`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/music/upload
 */
async function uploadMusic(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Audio file is required' });
    }
    const { title, category = 'Cinematic', mood = 'neutral', bpm = 90, duration = 30.0 } = req.body;
    const filePath = `/uploads/music/${req.file.filename}`;

    const result = await query(
      `INSERT INTO background_music_assets (user_id, title, category, mood, bpm, duration, file_path, source, license_id, is_ai_generated)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'User Upload', 3, FALSE)`,
      [req.user.id, (title || req.file.originalname).trim(), category, mood, Number(bpm) || 90, Number(duration) || 30.0, filePath]
    );

    const rows = await query('SELECT * FROM background_music_assets WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/music/analyze/:movieId
 */
async function analyzeAndInsertMusic(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const { mood } = req.body || {};
    const result = await smartAudioService.analyzeAndRecommendMusic(movieId, req.user.id, mood);
    res.json({
      success: true,
      data: result,
      message: `AI បានជ្រើសរើសភ្លេង "${result.music.title}" (${result.category}) ជាមួយ AI Ducking`,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/music/:id
 */
async function deleteMusic(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query('SELECT * FROM background_music_assets WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Custom music track not found' });
    }
    deleteFile(path.join(getUploadPath('music'), path.basename(rows[0].file_path)));
    await query('DELETE FROM background_music_assets WHERE id = ?', [id]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  musicUpload,
  listMusic,
  uploadMusic,
  analyzeAndInsertMusic,
  deleteMusic,
};
