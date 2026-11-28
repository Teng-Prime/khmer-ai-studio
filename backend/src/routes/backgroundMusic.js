const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const musicController = require('../controllers/backgroundMusicController');

router.use(authenticateToken);

router.get('/', musicController.listMusic);
router.post('/upload', musicController.musicUpload, musicController.uploadMusic);
router.post('/analyze/:movieId', musicController.analyzeAndInsertMusic);
router.delete('/:id', musicController.deleteMusic);

module.exports = router;
