const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const proExportController = require('../controllers/proExportController');

router.use(authenticateToken);

router.post('/estimate', proExportController.estimateExportSize);
router.post('/', proExportController.createProExport);
router.get('/movie/:movieId', proExportController.listProExportsForMovie);
router.get('/:jobId', proExportController.getProExportJob);
router.get('/:jobId/download', proExportController.downloadProExport);

module.exports = router;
