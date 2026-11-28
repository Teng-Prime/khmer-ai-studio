const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const sfxController = require('../controllers/soundEffectsController');

router.use(authenticateToken);

router.get('/', sfxController.listSfx);
router.post('/upload', sfxController.sfxUpload, sfxController.uploadSfx);
router.post('/analyze/:movieId', sfxController.analyzeAndInsertSfx);
router.delete('/:id', sfxController.deleteSfx);

module.exports = router;
