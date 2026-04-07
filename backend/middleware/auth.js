// middleware/auth.js — JWT verification middleware
const jwt = require('jsonwebtoken');
require('dotenv').config();

/**
 * Verify JWT from Authorization header
 * Adds req.user = { id, email, role } on success
 */
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader)
    return res.status(401).json({ success: false, message: 'No token provided' });

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : authHeader;

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err)
      return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    req.user = decoded;   // { id, name, email, role }
    next();
  });
}

/** Only allow admins */
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin')
    return res.status(403).json({ success: false, message: 'Admin access required' });
  next();
}

/** Allow admin + ambulance staff */
function staffOnly(req, res, next) {
  if (!['admin', 'ambulance'].includes(req.user.role))
    return res.status(403).json({ success: false, message: 'Staff access required' });
  next();
}

module.exports = { verifyToken, adminOnly, staffOnly };
