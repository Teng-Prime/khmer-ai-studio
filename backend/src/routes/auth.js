const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('ត្រូវការឈ្មោះ'),
    body('email').isEmail().normalizeEmail().withMessage('អ៊ីមែលមិនត្រឹមត្រូវ'),
    body('password').isLength({ min: 6 }).withMessage('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួអក្សរ'),
  ],
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('អ៊ីមែលមិនត្រឹមត្រូវ'),
    body('password').notEmpty().withMessage('ត្រូវការពាក្យសម្ងាត់'),
  ],
  login
);

router.get('/me', authenticateToken, getMe);

module.exports = router;
