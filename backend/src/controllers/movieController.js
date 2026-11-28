const fs = require('fs');
const path = require('path');
const Movie = require('../models/Movie');
const Project = require('../models/Project');
const { MOVIES_DIR } = require('../middleware/upload');
const sseManager = require('../utils/sseManager');
const { startAudioExtractJob } = require('../jobs/audioExtractJob');
const { startTranscribeJob } = require('../jobs/transcribeJob');
const { startTranslateJob } = require('../jobs/translateJob');
const { startTtsJob } = require('../jobs/ttsJob');

async function uploadMovie(req, res, next) {
  try {
    const { projectId } = req.body;
    if (!projectId) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        message: 'ត្រូវការលេខសម្គាល់គម្រោង (projectId)',
      });
    }

    const project = await Project.findByIdAndUser(projectId, req.user.id);
    if (!project) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញគម្រោងទេ',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'សូមជ្រើសរើសឯកសារវីដេអូដើម្បីផ្ទុកឡើង',
      });
    }

    const movie = await Movie.create({
      projectId: project.id,
      originalFilename: req.file.originalname,
      storedFilename: req.file.filename,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
    });

    res.status(201).json({
      success: true,
      message: 'ផ្ទុកឡើងភាពយន្តជោគជ័យ',
      movie,
    });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    next(err);
  }
}

async function getMovies(req, res, next) {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return res.status(400).json({
        success: false,
        message: 'ត្រូវការ projectId',
      });
    }

    const project = await Project.findByIdAndUser(projectId, req.user.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញគម្រោងទេ',
      });
    }

    const movies = await Movie.findByProject(project.id);
    res.json({ success: true, movies });
  } catch (err) {
    next(err);
  }
}

async function getMovie(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញភាពយន្តទេ',
      });
    }

    const jobs = await Movie.getProcessingJobs(movie.id);
    res.json({
      success: true,
      movie: {
        ...movie,
        jobs,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteMovie(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញភាពយន្តទេ',
      });
    }

    const filePath = path.join(MOVIES_DIR, movie.stored_filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await Movie.delete(movie.id);
    res.json({
      success: true,
      message: 'លុបភាពយន្តជោគជ័យ',
    });
  } catch (err) {
    next(err);
  }
}

async function getProcessingStatus(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({
        success: false,
        message: 'រកមិនឃើញភាពយន្តទេ',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const jobs = await Movie.getProcessingJobs(movie.id);
    res.write(
      `data: ${JSON.stringify({
        movieId: movie.id,
        status: movie.status,
        jobs,
      })}\n\n`
    );

    sseManager.addClient(movie.id, res);
  } catch (err) {
    next(err);
  }
}

async function extractAudio(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញភាពយន្តទេ' });
    }
    const { jobId } = await startAudioExtractJob(movie);
    res.status(202).json({
      success: true,
      jobId,
      message: 'កំពុងបំបែកសំឡេងពីវីដេអូ (Extracting audio)',
    });
  } catch (err) {
    next(err);
  }
}

async function transcribeMovie(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញភាពយន្តទេ' });
    }
    const { language } = req.body || {};
    const { jobId } = await startTranscribeJob(movie, { language });
    res.status(202).json({
      success: true,
      jobId,
      message: 'កំពុងបំប្លែងសំឡេងទៅជាអក្សរ (Transcribing)',
    });
  } catch (err) {
    next(err);
  }
}

async function translateMovie(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញភាពយន្តទេ' });
    }
    const style = req.body?.style || 'natural';
    const { jobId } = await startTranslateJob(movie, style);
    res.status(202).json({
      success: true,
      jobId,
      style,
      message: 'កំពុងបកប្រែជាភាសាខ្មែរ (Translating to Khmer)',
    });
  } catch (err) {
    next(err);
  }
}

async function generateMovieTts(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញភាពយន្តទេ' });
    }
    const { jobId, total } = await startTtsJob(movie, req.body || {});
    res.status(202).json({
      success: true,
      jobId,
      total,
      message: 'កំពុងបង្កើតសំឡេង AI ខ្មែរ (Generating Khmer TTS)',
    });
  } catch (err) {
    next(err);
  }
}

async function getMovieJobs(req, res, next) {
  try {
    const movie = await Movie.findByIdForUser(req.params.id, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញភាពយន្តទេ' });
    }
    const jobs = await Movie.getProcessingJobs(movie.id);
    res.json({ success: true, data: jobs });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadMovie,
  getMovies,
  getMovie,
  deleteMovie,
  getProcessingStatus,
  extractAudio,
  transcribeMovie,
  translateMovie,
  generateMovieTts,
  getMovieJobs,
};
