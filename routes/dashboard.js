// routes/dashboard.js
const express = require('express');
const router = express.Router();
const {
  showDashboard, getDashboardStatsAPI, getChartDataAPI,
  getCategoriesAPI, getRecommendationsAPI,
} = require('../controllers/dashboardController');
const { requireAuth, requireAuthAPI } = require('../middleware/auth');

// Page route
router.get('/', requireAuth, showDashboard);

// API routes (mounted under /api by app.js)
router.get('/dashboard/stats', requireAuthAPI, getDashboardStatsAPI);
router.get('/dashboard/chart', requireAuthAPI, getChartDataAPI);
router.get('/dashboard/categories', requireAuthAPI, getCategoriesAPI);
router.post('/dashboard/recommendations', requireAuthAPI, getRecommendationsAPI);

module.exports = router;
