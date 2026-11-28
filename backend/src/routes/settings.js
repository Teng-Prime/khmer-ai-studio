const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const settingsController = require('../controllers/settingsController');

router.use(authenticateToken);

router.get('/providers', settingsController.getProviderSettings);
router.put('/providers/:providerName', settingsController.updateProviderSettings);
router.patch('/providers/:providerName/toggle', settingsController.toggleProvider);
router.post('/providers/:providerName/test', settingsController.testProvider);

module.exports = router;
