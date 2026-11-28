const jwt = require('jsonwebtoken');

const DEFAULT_STUDIO_USER = {
  id: 1,
  email: 'studio@local',
  role: 'admin',
  name: 'Khmer Studio',
};

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const headerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = headerToken || req.query?.token || null;

  if (!token) {
    req.user = { ...DEFAULT_STUDIO_USER };
    return next();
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
    req.user = { ...DEFAULT_STUDIO_USER };
    next();
  }
}

module.exports = { authenticateToken };
