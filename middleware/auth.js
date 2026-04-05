// middleware/auth.js
'use strict';

const requireAuth = (req, res, next) => {
  if (req.session && req.session.userId) return next();
  req.session.returnTo = req.originalUrl;
  res.redirect('/auth/login');
};

const requireGuest = (req, res, next) => {
  if (req.session && req.session.userId) return res.redirect('/dashboard');
  next();
};

const attachUser = async (req, res, next) => {
  res.locals.user = null;
  res.locals.isAuthenticated = false;
  if (req.session && req.session.userId) {
    try {
      const User = require('../model/User');
      const user = await User.findById(req.session.userId).lean();
      if (user) {
        res.locals.user = user;
        res.locals.isAuthenticated = true;
      } else {
        // User deleted — clear stale session
        req.session.userId = null;
      }
    } catch (err) {
      console.error('attachUser error:', err.message);
    }
  }
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.session && req.session.userId && res.locals.user && res.locals.user.role === 'admin') {
    return next();
  }
  res.status(403).json({ error: 'Admin access required' });
};

const requireAuthAPI = (req, res, next) => {
  if (req.session && req.session.userId) return next();
  res.status(401).json({ success: false, error: 'Authentication required' });
};

module.exports = { requireAuth, requireGuest, attachUser, requireAdmin, requireAuthAPI };
