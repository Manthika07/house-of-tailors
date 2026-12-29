import express from 'express';
import jwt from 'jsonwebtoken';
import {
  findUserById,
  findUserByIdentifier,
  sanitizeUser,
  verifyPassword,
} from '../users.js';

const router = express.Router();

function getJwtSecret() {
  return process.env.JWT_SECRET || 'house-of-tailors-1977-dev-secret';
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication token is required.' });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session token.' });
  }
}

router.post('/login', (req, res) => {
  const { identifier, password, rememberMe } = req.body || {};

  if (!identifier || !password) {
    return res.status(400).json({
      message: 'Please enter both your username or email and password.',
    });
  }

  const user = findUserByIdentifier(identifier);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({
      message: 'Invalid username/email or password.',
    });
  }

  const expiresIn = rememberMe ? '30d' : '1d';
  const token = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn }
  );

  return res.json({
    message: 'Login successful.',
    token,
    user: sanitizeUser(user),
  });
});

router.get('/me', authenticateToken, (req, res) => {
  const user = findUserById(req.user.sub);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }
  return res.json({ user: sanitizeUser(user) });
});

router.post('/forgot-password', (req, res) => {
  const { identifier } = req.body || {};
  if (!identifier || !String(identifier).trim()) {
    return res.status(400).json({
      message: 'Please provide your username or email address.',
    });
  }

  // Always return a generic message to avoid user enumeration
  return res.json({
    message:
      'If an account matches that username or email, password reset instructions have been sent.',
  });
});

export default router;
