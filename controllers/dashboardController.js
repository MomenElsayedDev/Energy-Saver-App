// controllers/dashboardController.js
'use strict';

const User        = require('../model/User');
const EnergyEntry = require('../model/EnergyEntry');
const { getDashboardStats, getChartData, getCategoryBreakdown } = require('../service/energyService');
const { getEnergyRecommendations } = require('../service/aiService');
const { renderNavbar } = require('./authController');

// ─── Page ────────────────────────────────────────────────────────────────────
const showDashboard = async (req, res) => {
  try {
    // Guard: should not happen because requireAuth runs first, but be safe
    if (!req.session || !req.session.userId) {
      return res.redirect('/auth/login');
    }

    const user = await User.findById(req.session.userId).lean();
    if (!user) {
      // Session exists but user deleted — clear session and redirect
      req.session.destroy(() => {});
      return res.redirect('/auth/login');
    }

    const [stats, recentEntries] = await Promise.all([
      getDashboardStats(req.session.userId),
      EnergyEntry.find({ user: req.session.userId }).sort({ date: -1 }).limit(5).lean(),
    ]);

    const message = req.session.message || null;
    delete req.session.message;

    res.send(renderDashboard(user, stats, recentEntries, message));
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).send(`
      <html><body style="font-family:sans-serif;padding:2rem;background:#0f172a;color:#e2e8f0">
        <h2>&#9888; Dashboard Error</h2><p>${err.message}</p>
        <a href="/dashboard" style="color:#22d3ee">Retry</a>
      </body></html>`);
  }
};

// ─── API: stats ───────────────────────────────────────────────────────────────
const getDashboardStatsAPI = async (req, res) => {
  try {
    const stats = await getDashboardStats(req.session.userId);
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── API: chart data ──────────────────────────────────────────────────────────
const getChartDataAPI = async (req, res) => {
  try {
    const period = req.query.period || 'weekly';
    const data   = await getChartData(req.session.userId, period);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── API: category breakdown ──────────────────────────────────────────────────
const getCategoriesAPI = async (req, res) => {
  try {
    const data = await getCategoryBreakdown(req.session.userId);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── API: AI recommendations ──────────────────────────────────────────────────
const getRecommendationsAPI = async (req, res) => {
  try {
    const Device = require('../model/Device');
    const [user, devices, stats] = await Promise.all([
      User.findById(req.session.userId).lean(),
      Device.find({ user: req.session.userId, isActive: true }).lean(),
      getDashboardStats(req.session.userId),
    ]);
    const result = await getEnergyRecommendations({
      devices,
      energySummary: {
        monthlyAvg: stats.currentMonth.kwh,
        currentMonth: stats.currentMonth.kwh,
        monthlyCost: stats.currentMonth.cost,
        carbonKg: stats.currentMonth.carbon,
      },
      settings: user ? user.settings : {},
    });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── HTML ─────────────────────────────────────────────────────────────────────
const renderDashboard = (user, stats, recentEntries, message) => {
  // Safe defaults in case stats fields are missing
  const cur   = stats.currentMonth  || { kwh: 0, cost: 0, carbon: 0 };
  const prev  = stats.lastMonth     || { kwh: 0, cost: 0 };
  const chg   = stats.changePercent || 0;
  const devCt = stats.deviceCount   || 0;

  const firstName  = user.name ? user.name.split(' ')[0] : 'there';
  const changeClass = chg > 0 ? 'negative' : 'positive';
  const changeIcon  = chg > 0 ? '↑' : '↓';
  const dayOfMonth  = new Date().getDate() || 1;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Dashboard — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="/css/dashboard.css">
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
</head>
<body>
  ${renderNavbar(user)}

  <div class="page-container">
    ${message ? `<div class="alert alert-success alert-dismissible">${message} <button onclick="this.parentElement.remove()">&#215;</button></div>` : ''}

    <div class="page-header">
      <div>
        <h1>Energy Dashboard</h1>
        <p class="text-muted">Welcome back, ${firstName}! Here&rsquo;s your energy overview.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" onclick="exportData()">&#128229; Export</button>
        <a href="/energy/new" class="btn btn-primary">+ Log Energy</a>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon energy">&#9889;</div>
        <div class="stat-info">
          <span class="stat-label">This Month</span>
          <span class="stat-value">${cur.kwh.toFixed(1)} <small>kWh</small></span>
          <span class="stat-change ${changeClass}">${changeIcon} ${Math.abs(chg)}% vs last month</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon cost">&#128176;</div>
        <div class="stat-info">
          <span class="stat-label">Monthly Cost</span>
          <span class="stat-value">$${cur.cost.toFixed(2)}</span>
          <span class="stat-sub">~$${(cur.cost / dayOfMonth).toFixed(2)}/day avg</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon carbon">&#127807;</div>
        <div class="stat-info">
          <span class="stat-label">Carbon Footprint</span>
          <span class="stat-value">${cur.carbon.toFixed(1)} <small>kg CO&#8322;</small></span>
          <span class="stat-sub">This month so far</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon devices">&#128268;</div>
        <div class="stat-info">
          <span class="stat-label">Active Devices</span>
          <span class="stat-value">${devCt}</span>
          <span class="stat-sub"><a href="/devices">Manage devices &rarr;</a></span>
        </div>
      </div>
    </div>

    <!-- Charts -->
    <div class="charts-grid">
      <div class="card chart-card">
        <div class="card-header">
          <h3>Energy Consumption</h3>
          <div class="period-tabs">
            <button class="period-btn active" data-period="weekly">Weekly</button>
            <button class="period-btn" data-period="monthly">Monthly</button>
            <button class="period-btn" data-period="daily">Daily</button>
          </div>
        </div>
        <div class="chart-container">
          <canvas id="consumptionChart"></canvas>
        </div>
      </div>

      <div class="card chart-card">
        <div class="card-header">
          <h3>Usage by Category</h3>
          <button class="btn btn-sm btn-outline" onclick="loadCategories()">Refresh</button>
        </div>
        <div class="chart-container">
          <canvas id="categoryChart"></canvas>
        </div>
        <div id="categoryLegend" class="chart-legend"></div>
      </div>
    </div>

    <!-- AI + Recent Activity -->
    <div class="bottom-grid">
      <div class="card">
        <div class="card-header">
          <h3>&#129302; AI Recommendations</h3>
          <button class="btn btn-sm btn-outline" onclick="loadRecommendations()" id="aiBtn">Generate</button>
        </div>
        <div id="recommendations-container">
          <div class="empty-state-sm">
            <p>Click <strong>Generate</strong> to get AI-powered energy saving tips based on your usage data.</p>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Recent Activity</h3>
          <a href="/energy" class="btn btn-sm btn-outline">View All</a>
        </div>
        <div class="activity-list">
          ${recentEntries.length === 0
            ? '<div class="empty-state-sm"><p>No energy entries yet. <a href="/energy/new">Add your first entry</a></p></div>'
            : recentEntries.map(e => `
          <div class="activity-item">
            <div class="activity-icon">&#9889;</div>
            <div class="activity-details">
              <span class="activity-label">${e.category || 'General'} Usage</span>
              <span class="activity-meta">${new Date(e.date).toLocaleDateString()}</span>
            </div>
            <div class="activity-value">
              <span class="kwh">${(e.kwh || 0).toFixed(2)} kWh</span>
              <span class="cost">$${(e.cost || 0).toFixed(2)}</span>
            </div>
          </div>`).join('')}
        </div>
      </div>
    </div>
  </div>

  <script src="/js/main.js"></script>
  <script src="/js/dashboard.js"></script>
</body>
</html>`;
};

module.exports = {
  showDashboard,
  getDashboardStatsAPI,
  getChartDataAPI,
  getCategoriesAPI,
  getRecommendationsAPI,
};
