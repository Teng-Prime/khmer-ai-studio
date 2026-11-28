const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const characterController = require('../controllers/characterController');

router.use(authenticateToken);

router.get('/movie/:movieId', characterController.getCharacters);
router.post('/', characterController.createCharacter);
router.put('/:id', characterController.updateCharacter);
router.delete('/:id', characterController.deleteCharacter);

module.exports = router;
