const Movie = require('../models/Movie');
const smartEnhancementService = require('../services/smartEnhancementService');

/**
 * POST /api/smart-tools/:movieId/run
 * Body: { tool }
 */
async function runSmartTool(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const movie = await Movie.findByIdForUser(movieId, req.user.id);
    if (!movie) return res.status(404).json({ success: false, message: 'Movie not found' });

    const { tool } = req.body;
    if (!tool) return res.status(400).json({ success: false, message: 'tool is required' });

    const result = await smartEnhancementService.runTool(movieId, req.user.id, tool);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { runSmartTool };
