const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const headerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = headerToken || req.query?.token || null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'ត្រូវការការផ្ទៀងផ្ទាត់អត្តសញ្ញាណ (No token provided)',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_change_me');
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role || 'user',
    };
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Token មិនត្រឹមត្រូវ ឬផុតកំណត់ហើយ (Invalid or expired token)',
    });
  }
}

module.exports = { authenticateToken };
