const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const timelineController = require('../controllers/timelineController');

router.use(authenticateToken);

router.get('/:movieId', timelineController.getTimeline);
router.post('/:movieId/clips', timelineController.createClip);
router.post('/:movieId/restore', timelineController.restoreTimeline);
router.put('/clips/:clipId', timelineController.updateClip);
router.delete('/clips/:clipId', timelineController.deleteClip);
router.put('/tracks/:trackId', timelineController.updateTrack);

module.exports = router;
