const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const scraperController = require('../controllers/videoScraperController');

router.use(authenticateToken);

router.post('/extract', scraperController.extractVideos);
router.get('/extractions', scraperController.listExtractions);
router.get('/extractions/:id', scraperController.getExtraction);

router.post('/downloads', scraperController.startDownload);
router.get('/downloads', scraperController.listDownloads);
router.post('/downloads/:id/:action', scraperController.controlDownload);
router.get('/downloads/:id/file', scraperController.downloadFile);
router.delete('/downloads/:id', scraperController.deleteDownload);

router.get('/adapters', scraperController.listAdapters);

router.get('/sessions', scraperController.listSessions);
router.post('/sessions', scraperController.saveSession);
router.delete('/sessions/:id', scraperController.deleteSession);

module.exports = router;
