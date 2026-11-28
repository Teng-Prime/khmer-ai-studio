const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const smartToolsController = require('../controllers/smartToolsController');

router.use(authenticateToken);

router.post('/:movieId/run', smartToolsController.runSmartTool);

module.exports = router;
