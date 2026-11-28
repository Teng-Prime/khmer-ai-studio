const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { movieUpload } = require('../middleware/upload');
const libraryController = require('../controllers/libraryController');

router.use(authenticateToken);

router.get('/', libraryController.getLibrary);
router.get('/storage', libraryController.getStorageUsage);
router.get('/local-stream', libraryController.streamLocalVideo);
router.post('/local-folder/scan', libraryController.scanLocalFolder);
router.post('/local-folder/use', libraryController.useLocalFolderVideo);
router.post('/upload', movieUpload, libraryController.uploadLocalMovie);
router.post('/import', libraryController.importFromDiscovery);
router.post('/import-url/inspect', libraryController.inspectUrl);
router.post('/import-url', libraryController.importByUrl);
router.patch('/:id', libraryController.updateLibraryItem);
router.delete('/:id', libraryController.deleteLibraryItem);
router.post('/:id/start-khmer-dubbing', libraryController.startKhmerDubbing);
router.post('/:id/pipeline/:action', libraryController.controlPipeline);

module.exports = router;
