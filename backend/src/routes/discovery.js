const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const discoveryController = require('../controllers/discoveryController');

router.use(authenticateToken);

router.get('/search', discoveryController.searchMovies);
router.get('/categories', discoveryController.getCategories);
router.get('/history', discoveryController.getHistory);

module.exports = router;
