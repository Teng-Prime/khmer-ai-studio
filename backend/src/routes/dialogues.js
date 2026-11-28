const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const dialogueController = require('../controllers/dialogueController');

router.use(authenticateToken);

router.get('/movie/:movieId', dialogueController.getDialogues);
router.post('/movie/:movieId/translate', dialogueController.updateTranslationStyle);
router.post('/movie/:movieId/approve-all', dialogueController.bulkApprove);
router.get('/movie/:movieId/subtitles', dialogueController.exportSubtitles);

router.put('/:id', dialogueController.updateDialogue);
router.post('/:id/approve', dialogueController.approveDialogue);

module.exports = router;
