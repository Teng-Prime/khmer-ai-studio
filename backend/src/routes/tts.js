const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const ttsController = require('../controllers/ttsController');

router.use(authenticateToken);

router.get('/providers', ttsController.getProviders);
router.post('/test', ttsController.testProvider);
router.post('/preview', ttsController.previewVoice);
router.post('/synthesize/:dialogueId', ttsController.synthesizeDialogue);
router.post('/synthesize-all/:movieId', ttsController.synthesizeAll);

module.exports = router;
