const express = require('express');
const {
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
} = require('../controllers/movieController');
const { authenticateToken } = require('../middleware/auth');
const { movieUpload } = require('../middleware/upload');

const router = express.Router();

router.use(authenticateToken);

router.post('/upload', movieUpload, uploadMovie);
router.get('/', getMovies);
router.get('/:id', getMovie);
router.get('/:id/status', getProcessingStatus);
router.get('/:id/stream', getProcessingStatus);
router.get('/:id/jobs', getMovieJobs);
router.post('/:id/extract', extractAudio);
router.post('/:id/transcribe', transcribeMovie);
router.post('/:id/translate', translateMovie);
router.post('/:id/tts', generateMovieTts);
router.delete('/:id', deleteMovie);

module.exports = router;
