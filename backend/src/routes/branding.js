const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const brandingController = require('../controllers/brandingController');

router.use(authenticateToken);

router.get('/movie/:movieId', brandingController.getBrandingForMovie);
router.post('/overlay', brandingController.brandingUpload, brandingController.createOverlay);
router.put('/overlay/:id', brandingController.updateOverlay);
router.delete('/overlay/:id', brandingController.deleteOverlay);
router.post('/ads', brandingController.adUpload, brandingController.createAdClip);
router.delete('/ads/:id', brandingController.deleteAdClip);

module.exports = router;
