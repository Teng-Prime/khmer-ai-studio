const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const sourcesController = require('../controllers/sourcesController');

router.use(authenticateToken);

router.get('/', sourcesController.getSources);
router.post('/', sourcesController.createSource);
router.put('/:id', sourcesController.updateSource);
router.delete('/:id', sourcesController.deleteSource);
router.post('/:id/test', sourcesController.testSource);
router.post('/:id/toggle', sourcesController.toggleSource);

module.exports = router;
