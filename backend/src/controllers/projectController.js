const { validationResult } = require('express-validator');
const Project = require('../models/Project');
const Movie = require('../models/Movie');
const { query } = require('../config/database');

async function getProjects(req, res, next) {
  try {
    const { page = 1, limit = 12, status, search } = req.query;
    const result = await Project.findAllByUser(req.user.id, {
      page: Number(page),
      limit: Number(limit),
      status,
      search,
    });
    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

async function createProject(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'សូមបញ្ចូលឈ្មោះគម្រោង',
        errors: errors.array(),
      });
    }

    const { name, description, source_language } = req.body;
    const project = await Project.create({
      userId: req.user.id,
      name,
      description,
      sourceLanguage: source_language || 'auto',
    });

    res.status(201).json({
      success: true,
      message: 'បង្កើតគម្រោងជោគជ័យ',
      project,
    });
  } catch (err) {
    next(err);
  }
}

async function getProject(req, res, next) {
  try {
    const project = await Project.findByIdAndUser(req.params.id, req.user.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញគម្រោងទេ',
      });
    }

    const movies = await Movie.findByProject(project.id);
    res.json({
      success: true,
      project: {
        ...project,
        movies,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateProject(req, res, next) {
  try {
    const existing = await Project.findByIdAndUser(req.params.id, req.user.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញគម្រោងទេ',
      });
    }

    const updated = await Project.update(req.params.id, req.user.id, req.body);
    res.json({
      success: true,
      message: 'កែប្រែគម្រោងជោគជ័យ',
      project: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteProject(req, res, next) {
  try {
    const deleted = await Project.delete(req.params.id, req.user.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញគម្រោងទេ',
      });
    }
    res.json({
      success: true,
      message: 'លុបគម្រោងជោគជ័យ',
    });
  } catch (err) {
    next(err);
  }
}

async function getProjectStats(req, res, next) {
  try {
    const stats = await Project.getStatsByUser(req.user.id);
    const activeJobs = await query(
      `SELECT pj.*, m.original_filename, p.name AS project_name, p.id AS project_id
       FROM processing_jobs pj
       INNER JOIN movies m ON m.id = pj.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       WHERE p.user_id = ? AND pj.status IN ('queued', 'running')
       ORDER BY pj.created_at DESC
       LIMIT 10`,
      [req.user.id]
    );

    res.json({
      success: true,
      stats,
      activeJobs,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  getProjectStats,
};
