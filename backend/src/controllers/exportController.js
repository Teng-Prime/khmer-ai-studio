const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');
const { runExportJob } = require('../jobs/exportJob');
const { getUploadPath } = require('../utils/fileUtils');

/**
 * POST /api/export
 * Queue a new export job using exportJob pipeline.
 */
async function createExportJob(req, res, next) {
  try {
    const opts = req.body.options || req.body;
    const projectId = req.body.projectId ?? opts.projectId;
    const movieId = req.body.movieId ?? opts.movieId;
    const resolution = opts.resolution || 'original';
    const format = opts.format || 'mp4';
    const burnSubtitles = Boolean(opts.burnSubtitles ?? opts.burn_subtitles ?? false);
    const originalVolume = opts.originalVolume ?? opts.originalAudioVolume ?? 0.15;
    const fontSize = opts.fontSize ?? 28;
    const fontColor = opts.fontColor || 'white';

    if (!projectId && !movieId) {
      return res.status(400).json({ success: false, message: 'projectId or movieId is required' });
    }

    let movie;
    if (movieId) {
      const rows = await query(
        `SELECT m.*, p.id AS project_id FROM movies m
         INNER JOIN projects p ON p.id = m.project_id
         WHERE m.id = ? AND p.user_id = ? LIMIT 1`,
        [movieId, req.user.id]
      );
      movie = rows[0];
    } else {
      const rows = await query(
        `SELECT m.*, p.id AS project_id FROM movies m
         INNER JOIN projects p ON p.id = m.project_id
         WHERE p.id = ? AND p.user_id = ?
         ORDER BY m.created_at DESC LIMIT 1`,
        [projectId, req.user.id]
      );
      movie = rows[0];
    }

    if (!movie) {
      return res.status(404).json({ success: false, message: 'Movie or project not found' });
    }

    const options = { resolution, format, burnSubtitles, originalVolume, fontSize, fontColor };
    const result = await query(
      `INSERT INTO export_jobs (project_id, movie_id, status, progress, options)
       VALUES (?, ?, 'queued', 0, ?)`,
      [movie.project_id, movie.id, JSON.stringify(options)]
    );

    const jobId = result.insertId;
    runExportJob(jobId, movie, options);

    res.status(202).json({
      success: true,
      data: {
        id: jobId,
        project_id: movie.project_id,
        movie_id: movie.id,
        status: 'queued',
        progress: 0,
        options,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/export/project/:projectId
 * List all export jobs for a project.
 */
async function getProjectExports(req, res, next) {
  try {
    const projectId = Number(req.params.projectId);
    const rows = await query(
      `SELECT e.* FROM export_jobs e
       INNER JOIN projects p ON p.id = e.project_id
       WHERE e.project_id = ? AND p.user_id = ?
       ORDER BY e.created_at DESC`,
      [projectId, req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/export/history
 * List all processing_jobs and export_jobs across the user's projects.
 */
async function getJobHistory(req, res, next) {
  try {
    const processingJobs = await query(
      `SELECT pj.*, m.original_filename, p.id AS project_id, p.name AS project_name
       FROM processing_jobs pj
       INNER JOIN movies m ON m.id = pj.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       WHERE p.user_id = ?
       ORDER BY pj.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    const exportJobs = await query(
      `SELECT ej.*, p.name AS project_name, m.original_filename
       FROM export_jobs ej
       INNER JOIN projects p ON p.id = ej.project_id
       LEFT JOIN movies m ON m.id = ej.movie_id
       WHERE p.user_id = ?
       ORDER BY ej.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        processingJobs,
        exportJobs,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/export/:jobId
 */
async function getExportJob(req, res, next) {
  try {
    const jobId = Number(req.params.jobId);
    const rows = await query(
      `SELECT e.* FROM export_jobs e
       INNER JOIN projects p ON p.id = e.project_id
       WHERE e.id = ? AND p.user_id = ? LIMIT 1`,
      [jobId, req.user.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Export job not found' });
    }

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/export/:jobId/download
 */
async function downloadExport(req, res, next) {
  try {
    const jobId = Number(req.params.jobId);
    const rows = await query(
      `SELECT e.* FROM export_jobs e
       INNER JOIN projects p ON p.id = e.project_id
       WHERE e.id = ? AND p.user_id = ? LIMIT 1`,
      [jobId, req.user.id]
    );

    const job = rows[0];
    if (!job) {
      return res.status(404).json({ success: false, message: 'Export job not found' });
    }
    if (job.status !== 'completed' || !job.output_filename) {
      return res.status(400).json({ success: false, message: 'Export is not ready for download' });
    }

    const filePath = path.join(getUploadPath('exports'), job.output_filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Exported file missing on disk' });
    }

    return res.download(filePath, job.output_filename);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/export/options
 */
function getExportOptions(req, res) {
  res.json({
    success: true,
    data: {
      resolutions: [
        { id: 'original', label: 'Original Quality' },
        { id: '720p', label: 'HD 720p' },
        { id: '1080p', label: 'Full HD 1080p' },
        { id: '4k', label: '4K Ultra HD' },
      ],
      formats: [
        { id: 'mp4', label: 'MP4 Video (H.264 + AAC)' },
        { id: 'mkv', label: 'MKV Video' },
        { id: 'khmer_audio', label: 'Khmer Voice Only (.mp3)' },
        { id: 'srt', label: 'Khmer Subtitles (.srt)' },
        { id: 'vtt', label: 'WebVTT Subtitles (.vtt)' },
      ],
      subtitleColors: ['white', 'yellow'],
    },
  });
}

module.exports = {
  createExportJob,
  getProjectExports,
  getJobHistory,
  getExportJob,
  downloadExport,
  getExportOptions,
};
