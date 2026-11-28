const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const Movie = require('../models/Movie');
const proExportService = require('../services/proExportService');
const { getUploadPath } = require('../utils/fileUtils');

/**
 * POST /api/pro-export/estimate
 */
async function estimateExportSize(req, res, next) {
  try {
    const { movieId, resolution = '1080p', fps = 30, codec = 'h264', audio_bitrate = '192k' } = req.body;
    const movie = await Movie.findByIdForUser(Number(movieId), req.user.id);
    if (!movie) return res.status(404).json({ success: false, message: 'Movie not found' });

    const estimate = proExportService.estimateSize(movie, { resolution, fps, codec, audio_bitrate });
    res.json({ success: true, data: estimate });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/pro-export
 */
async function createProExport(req, res, next) {
  try {
    const {
      movieId,
      resolution = '1080p',
      fps = 30,
      codec = 'h264',
      audio_bitrate = '192k',
      burn_subtitles = false,
      include_srt = true,
      include_logo = true,
      include_ads = true,
      include_music = true,
      include_sfx = true,
    } = req.body;

    const movie = await Movie.findByIdForUser(Number(movieId), req.user.id);
    if (!movie) return res.status(404).json({ success: false, message: 'Movie not found' });

    const estimate = proExportService.estimateSize(movie, { resolution, fps, codec, audio_bitrate });

    const result = await query(
      `INSERT INTO video_export_jobs
       (project_id, movie_id, user_id, status, progress, resolution, fps, codec, audio_bitrate, burn_subtitles, include_srt, include_logo, include_ads, include_music, include_sfx, estimated_size_bytes)
       VALUES (?, ?, ?, 'queued', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        movie.project_id,
        movie.id,
        req.user.id,
        resolution,
        Number(fps),
        codec,
        audio_bitrate,
        Boolean(burn_subtitles),
        Boolean(include_srt),
        Boolean(include_logo),
        Boolean(include_ads),
        Boolean(include_music),
        Boolean(include_sfx),
        estimate.estimatedBytes,
      ]
    );

    const jobId = result.insertId;
    proExportService.renderProExport(jobId, movie, {
      resolution,
      fps,
      codec,
      audio_bitrate,
      burn_subtitles,
      include_srt,
      include_logo,
      include_ads,
      include_music,
      include_sfx,
    });

    const rows = await query('SELECT * FROM video_export_jobs WHERE id = ? LIMIT 1', [jobId]);
    res.status(202).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/pro-export/movie/:movieId
 */
async function listProExportsForMovie(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const rows = await query(
      'SELECT * FROM video_export_jobs WHERE movie_id = ? AND user_id = ? ORDER BY created_at DESC',
      [movieId, req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/pro-export/:jobId
 */
async function getProExportJob(req, res, next) {
  try {
    const jobId = Number(req.params.jobId);
    const rows = await query(
      'SELECT * FROM video_export_jobs WHERE id = ? AND user_id = ? LIMIT 1',
      [jobId, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: 'Export job not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/pro-export/:jobId/download
 */
async function downloadProExport(req, res, next) {
  try {
    const jobId = Number(req.params.jobId);
    const type = req.query.type || req.query.format || 'video'; // 'video' | 'srt'
    const rows = await query(
      'SELECT * FROM video_export_jobs WHERE id = ? AND user_id = ? LIMIT 1',
      [jobId, req.user.id]
    );
    const job = rows[0];
    if (!job) return res.status(404).json({ success: false, message: 'Export job not found' });

    const filename = type === 'srt' ? job.srt_filename : job.output_filename;
    if (!filename) return res.status(400).json({ success: false, message: 'Requested export file is not available' });

    const filePath = path.join(getUploadPath('exports'), filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File missing on disk' });

    return res.download(filePath, filename);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  estimateExportSize,
  createProExport,
  listProExportsForMovie,
  getProExportJob,
  downloadProExport,
};
