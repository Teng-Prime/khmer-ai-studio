const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const exportController = require('../controllers/exportController');

router.use(authenticateToken);

router.get('/options', exportController.getExportOptions);
router.get('/history', exportController.getJobHistory);
router.get('/project/:projectId', exportController.getProjectExports);
router.post('/', exportController.createExportJob);
router.get('/:jobId', exportController.getExportJob);
router.get('/:jobId/download', exportController.downloadExport);

module.exports = router;
