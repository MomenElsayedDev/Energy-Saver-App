// routes/settings.js
const express = require('express');
const router = express.Router();
const {
  showSettings, updateGeneralSettings,
  updateNotificationSettings, updateDashboardSettings, getSettingsAPI,
} = require('../controllers/settingsController');
const { requireAuth, requireAuthAPI } = require('../middleware/auth');

// Page routes
router.get('/', requireAuth, showSettings);
router.post('/general', requireAuth, updateGeneralSettings);
router.post('/notifications', requireAuth, updateNotificationSettings);
router.post('/dashboard', requireAuth, updateDashboardSettings);

// API route (mounted under /api by app.js)
router.get('/settings', requireAuthAPI, getSettingsAPI);

module.exports = router;
