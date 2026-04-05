// app.js — Express application factory
'use strict';

const express        = require('express');
const morgan         = require('morgan');
const path           = require('path');
const sessionMW      = require('./config/session');
const { attachUser } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Route modules
const authRoutes      = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const deviceRoutes    = require('./routes/devices');
const energyRoutes    = require('./routes/energy');
const kanbanRoutes    = require('./routes/kanban');
const settingsRoutes  = require('./routes/settings');

const createApp = () => {
  const app = express();

  // ── Core middleware ──────────────────────────────────────────────────────
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(express.static(path.join(__dirname, 'public'), {
    maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
    etag: true,
  }));
  app.use(sessionMW);
  app.use(attachUser);

  // ── Security headers ─────────────────────────────────────────────────────
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
  });

  // ── Root redirect ────────────────────────────────────────────────────────
  app.get('/', (req, res) => {
    res.redirect(req.session && req.session.userId ? '/dashboard' : '/auth/login');
  });

  // ── Page routes ──────────────────────────────────────────────────────────
  app.use('/auth',      authRoutes);
  app.use('/dashboard', dashboardRoutes);
  app.use('/devices',   deviceRoutes);
  app.use('/energy',    energyRoutes);
  app.use('/kanban',    kanbanRoutes);
  app.use('/settings',  settingsRoutes);

  // ── API routes (all under /api prefix) ──────────────────────────────────
  app.use('/api', dashboardRoutes);
  app.use('/api', deviceRoutes);
  app.use('/api', energyRoutes);
  app.use('/api', kanbanRoutes);
  app.use('/api', settingsRoutes);

  // ── Error handling ───────────────────────────────────────────────────────
  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
