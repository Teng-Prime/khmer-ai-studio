const Movie = require('../models/Movie');
const timelineService = require('../services/timelineService');

/**
 * GET /api/timeline/:movieId
 */
async function getTimeline(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const movie = await Movie.findByIdForUser(movieId, req.user.id);
    if (!movie) return res.status(404).json({ success: false, message: 'Movie not found' });

    const state = await timelineService.getTimelineState(movieId);
    res.json({ success: true, data: state });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/timeline/:movieId/clips
 */
async function createClip(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const movie = await Movie.findByIdForUser(movieId, req.user.id);
    if (!movie) return res.status(404).json({ success: false, message: 'Movie not found' });

    const clip = await timelineService.addClip(movieId, req.body);
    res.status(201).json({ success: true, data: clip });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/timeline/clips/:clipId
 */
async function updateClip(req, res, next) {
  try {
    const clipId = Number(req.params.clipId);
    const updated = await timelineService.updateClip(clipId, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'Clip not found' });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/timeline/clips/:clipId
 */
async function deleteClip(req, res, next) {
  try {
    const clipId = Number(req.params.clipId);
    const ok = await timelineService.deleteClip(clipId);
    if (!ok) return res.status(404).json({ success: false, message: 'Clip not found' });
    res.json({ success: true, message: 'Clip deleted' });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/timeline/:movieId/restore
 */
async function restoreTimeline(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const movie = await Movie.findByIdForUser(movieId, req.user.id);
    if (!movie) return res.status(404).json({ success: false, message: 'Movie not found' });

    const state = await timelineService.restoreTimelineState(movieId, req.body.snapshot || req.body);
    res.json({ success: true, data: state });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/timeline/tracks/:trackId
 */
async function updateTrack(req, res, next) {
  try {
    const trackId = Number(req.params.trackId);
    const updated = await timelineService.updateTrack(trackId, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'Track not found' });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getTimeline,
  createClip,
  updateClip,
  deleteClip,
  restoreTimeline,
  updateTrack,
};
