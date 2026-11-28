const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const libraryController = require('../controllers/libraryController');

router.use(authenticateToken);

router.get('/', libraryController.getLibrary);
router.get('/storage', libraryController.getStorageUsage);
router.post('/import', libraryController.importFromDiscovery);
router.post('/import-url/inspect', libraryController.inspectUrl);
router.post('/import-url', libraryController.importByUrl);
router.patch('/:id', libraryController.updateLibraryItem);
router.delete('/:id', libraryController.deleteLibraryItem);
router.post('/:id/start-khmer-dubbing', libraryController.startKhmerDubbing);
router.post('/:id/pipeline/:action', libraryController.controlPipeline);

module.exports = router;
