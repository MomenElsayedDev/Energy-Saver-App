// controllers/settingsController.js
// User settings and preferences management

const User = require('../model/User');
const { renderNavbar } = require('./authController');

/**
 * GET /settings - Show settings page
 */
const showSettings = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).lean();
    if (!user) return res.redirect('/auth/login');

    const success = req.session.settingsSuccess || null;
    const errors = req.session.formErrors || [];
    delete req.session.settingsSuccess;
    delete req.session.formErrors;

    res.send(renderSettingsPage(user, { success, errors }));
  } catch (err) {
    console.error('Settings error:', err);
    res.redirect('/dashboard');
  }
};

/**
 * POST /settings/general - Update general settings
 */
const updateGeneralSettings = async (req, res) => {
  try {
    const { energyUnit, currency, electricityRate, theme } = req.body;

    await User.findByIdAndUpdate(req.session.userId, {
      'settings.energyUnit': energyUnit || 'kWh',
      'settings.currency': currency || 'USD',
      'settings.electricityRate': parseFloat(electricityRate) || 0.12,
      'settings.theme': theme || 'light',
    });

    req.session.settingsSuccess = 'General settings saved successfully!';
    res.redirect('/settings');
  } catch (err) {
    console.error('Update general settings error:', err);
    req.session.formErrors = [{ msg: err.message }];
    res.redirect('/settings');
  }
};

/**
 * POST /settings/notifications - Update notification preferences
 */
const updateNotificationSettings = async (req, res) => {
  try {
    const { emailAlerts, usageAlerts, weeklyReport, alertThreshold } = req.body;

    await User.findByIdAndUpdate(req.session.userId, {
      'settings.notifications.emailAlerts': emailAlerts === 'on',
      'settings.notifications.usageAlerts': usageAlerts === 'on',
      'settings.notifications.weeklyReport': weeklyReport === 'on',
      'settings.notifications.alertThreshold': parseFloat(alertThreshold) || 100,
    });

    req.session.settingsSuccess = 'Notification preferences updated!';
    res.redirect('/settings');
  } catch (err) {
    console.error('Update notifications error:', err);
    req.session.formErrors = [{ msg: err.message }];
    res.redirect('/settings');
  }
};

/**
 * POST /settings/dashboard - Update dashboard preferences
 */
const updateDashboardSettings = async (req, res) => {
  try {
    const { defaultView, showCostEstimate, showCarbonFootprint, chartType } = req.body;

    await User.findByIdAndUpdate(req.session.userId, {
      'settings.dashboard.defaultView': defaultView || 'weekly',
      'settings.dashboard.showCostEstimate': showCostEstimate === 'on',
      'settings.dashboard.showCarbonFootprint': showCarbonFootprint === 'on',
      'settings.dashboard.chartType': chartType || 'bar',
    });

    req.session.settingsSuccess = 'Dashboard preferences updated!';
    res.redirect('/settings');
  } catch (err) {
    console.error('Update dashboard settings error:', err);
    req.session.formErrors = [{ msg: err.message }];
    res.redirect('/settings');
  }
};

/**
 * GET /api/settings - Get settings as JSON
 */
const getSettingsAPI = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).lean();
    res.json({ success: true, data: user.settings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── HTML Renderer ────────────────────────────────────────────────────────────

const renderSettingsPage = (user, { success, errors }) => {
  const s = user.settings || {};
  const notif = s.notifications || {};
  const dash = s.dashboard || {};

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Settings — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="/css/settings.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container">
    <div class="page-header">
      <div>
        <h1>⚙️ Settings</h1>
        <p class="text-muted">Configure your energy monitoring preferences</p>
      </div>
    </div>

    ${success ? `<div class="alert alert-success alert-dismissible">${success} <button onclick="this.parentElement.remove()">×</button></div>` : ''}
    ${errors.length > 0 ? `<div class="alert alert-error">${errors.map(e => e.msg).join('<br>')}</div>` : ''}

    <div class="settings-layout">
      <!-- Settings Nav -->
      <nav class="settings-nav">
        <a href="#general" data-tab="general" class="settings-nav-link active" onclick="showTab('general', this)">
          <span>🔧</span> General
        </a>
        <a href="#notifications" data-tab="notifications" class="settings-nav-link" onclick="showTab('notifications', this)">
          <span>🔔</span> Notifications
        </a>
        <a href="#dashboard" data-tab="dashboard" class="settings-nav-link" onclick="showTab('dashboard', this)">
          <span>📊</span> Dashboard
        </a>
        <a href="#account" data-tab="account" class="settings-nav-link" onclick="showTab('account', this)">
          <span>👤</span> Account
        </a>
      </nav>

      <!-- Settings Content -->
      <div class="settings-content">

        <!-- General Tab -->
        <div id="tab-general" class="settings-tab active">
          <div class="card">
            <div class="card-header">
              <h3>General Preferences</h3>
            </div>
            <form action="/settings/general" method="POST">
              <div class="form-grid">
                <div class="form-group">
                  <label>Energy Unit</label>
                  <select name="energyUnit">
                    <option value="kWh" ${s.energyUnit === 'kWh' ? 'selected' : ''}>kWh (Kilowatt-hours)</option>
                    <option value="MWh" ${s.energyUnit === 'MWh' ? 'selected' : ''}>MWh (Megawatt-hours)</option>
                    <option value="BTU" ${s.energyUnit === 'BTU' ? 'selected' : ''}>BTU</option>
                  </select>
                  <span class="form-hint">Unit displayed throughout the app</span>
                </div>
                <div class="form-group">
                  <label>Currency</label>
                  <select name="currency">
                    <option value="USD" ${s.currency === 'USD' ? 'selected' : ''}>$ USD</option>
                    <option value="EUR" ${s.currency === 'EUR' ? 'selected' : ''}>€ EUR</option>
                    <option value="GBP" ${s.currency === 'GBP' ? 'selected' : ''}>£ GBP</option>
                    <option value="EGP" ${s.currency === 'EGP' ? 'selected' : ''}>ج.م EGP</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Electricity Rate (per kWh)</label>
                  <div class="input-prefix">
                    <span class="prefix">$</span>
                    <input type="number" name="electricityRate"
                      value="${s.electricityRate || 0.12}" min="0" step="0.001"
                      placeholder="0.120">
                  </div>
                  <span class="form-hint">Used to calculate cost estimates</span>
                </div>
                <div class="form-group">
                  <label>App Theme</label>
                  <div class="theme-selector">
                    <label class="theme-option ${s.theme === 'light' ? 'active' : ''}">
                      <input type="radio" name="theme" value="light" ${s.theme === 'light' ? 'checked' : ''}>
                      <span class="theme-preview theme-light">☀️ Light</span>
                    </label>
                    <label class="theme-option ${s.theme === 'dark' ? 'active' : ''}">
                      <input type="radio" name="theme" value="dark" ${s.theme === 'dark' ? 'checked' : ''}>
                      <span class="theme-preview theme-dark">🌙 Dark</span>
                    </label>
                    <label class="theme-option ${s.theme === 'auto' ? 'active' : ''}">
                      <input type="radio" name="theme" value="auto" ${s.theme === 'auto' ? 'checked' : ''}>
                      <span class="theme-preview theme-auto">⚡ Auto</span>
                    </label>
                  </div>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save General Settings</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Notifications Tab -->
        <div id="tab-notifications" class="settings-tab" style="display:none">
          <div class="card">
            <div class="card-header">
              <h3>Notification Preferences</h3>
            </div>
            <form action="/settings/notifications" method="POST">
              <div class="toggle-list">
                <div class="toggle-item">
                  <div class="toggle-info">
                    <span class="toggle-label">Email Alerts</span>
                    <span class="toggle-desc">Receive energy usage alerts via email</span>
                  </div>
                  <label class="toggle-switch">
                    <input type="checkbox" name="emailAlerts" ${notif.emailAlerts ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                  </label>
                </div>
                <div class="toggle-item">
                  <div class="toggle-info">
                    <span class="toggle-label">Usage Threshold Alerts</span>
                    <span class="toggle-desc">Notify when consumption exceeds your threshold</span>
                  </div>
                  <label class="toggle-switch">
                    <input type="checkbox" name="usageAlerts" ${notif.usageAlerts ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                  </label>
                </div>
                <div class="toggle-item">
                  <div class="toggle-info">
                    <span class="toggle-label">Weekly Summary Report</span>
                    <span class="toggle-desc">Receive a weekly energy usage summary</span>
                  </div>
                  <label class="toggle-switch">
                    <input type="checkbox" name="weeklyReport" ${notif.weeklyReport ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                  </label>
                </div>
              </div>
              <div class="form-group" style="margin-top:1.5rem">
                <label>Alert Threshold (kWh/day)</label>
                <input type="number" name="alertThreshold"
                  value="${notif.alertThreshold || 100}" min="1" max="9999" step="1">
                <span class="form-hint">Get notified when daily usage exceeds this value</span>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save Notification Settings</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Dashboard Tab -->
        <div id="tab-dashboard" class="settings-tab" style="display:none">
          <div class="card">
            <div class="card-header">
              <h3>Dashboard Preferences</h3>
            </div>
            <form action="/settings/dashboard" method="POST">
              <div class="form-grid">
                <div class="form-group">
                  <label>Default View Period</label>
                  <select name="defaultView">
                    <option value="daily" ${dash.defaultView === 'daily' ? 'selected' : ''}>Daily</option>
                    <option value="weekly" ${dash.defaultView === 'weekly' ? 'selected' : ''}>Weekly</option>
                    <option value="monthly" ${dash.defaultView === 'monthly' ? 'selected' : ''}>Monthly</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Default Chart Type</label>
                  <select name="chartType">
                    <option value="bar" ${dash.chartType === 'bar' ? 'selected' : ''}>Bar Chart</option>
                    <option value="line" ${dash.chartType === 'line' ? 'selected' : ''}>Line Chart</option>
                    <option value="area" ${dash.chartType === 'area' ? 'selected' : ''}>Area Chart</option>
                  </select>
                </div>
              </div>
              <div class="toggle-list">
                <div class="toggle-item">
                  <div class="toggle-info">
                    <span class="toggle-label">Show Cost Estimates</span>
                    <span class="toggle-desc">Display estimated electricity costs on dashboard</span>
                  </div>
                  <label class="toggle-switch">
                    <input type="checkbox" name="showCostEstimate" ${dash.showCostEstimate !== false ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                  </label>
                </div>
                <div class="toggle-item">
                  <div class="toggle-info">
                    <span class="toggle-label">Show Carbon Footprint</span>
                    <span class="toggle-desc">Display CO₂ emissions data on dashboard</span>
                  </div>
                  <label class="toggle-switch">
                    <input type="checkbox" name="showCarbonFootprint" ${dash.showCarbonFootprint !== false ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                  </label>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save Dashboard Settings</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Account Tab -->
        <div id="tab-account" class="settings-tab" style="display:none">
          <div class="card">
            <div class="card-header">
              <h3>Account Information</h3>
            </div>
            <div class="account-info">
              <div class="account-avatar">
                ${user.name.split(' ').map(n => n[0]).join('').toUpperCase()}
              </div>
              <div class="account-details">
                <h3>${user.name}</h3>
                <p>${user.email}</p>
                <p class="text-muted">Member since ${new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}</p>
                ${user.lastLogin ? `<p class="text-muted">Last login: ${new Date(user.lastLogin).toLocaleString()}</p>` : ''}
              </div>
            </div>
            <div class="account-actions">
              <a href="/auth/profile" class="btn btn-outline">Edit Profile & Password</a>
            </div>
          </div>

          <div class="card" style="margin-top:1rem;border-color:#ef4444">
            <div class="card-header">
              <h3 style="color:#ef4444">Danger Zone</h3>
            </div>
            <p>Once you delete your account, all data will be permanently removed. This action cannot be undone.</p>
            <button class="btn btn-danger" onclick="alert('Account deletion is disabled in demo mode.')">
              Delete My Account
            </button>
          </div>
        </div>

      </div>
    </div>
  </div>

  <script src="/js/main.js"></script>
  <script>
    function showTab(tabName, el) {
      document.querySelectorAll('.settings-tab').forEach(function(t){ t.style.display='none'; });
      document.querySelectorAll('.settings-nav-link').forEach(function(l){ l.classList.remove('active'); });
      document.getElementById('tab-' + tabName).style.display = 'block';
      el.classList.add('active');
    }
    (function() {
      var hash = window.location.hash.replace('#', '');
      if (!hash) return;
      var link = document.querySelector('[data-tab="' + hash + '"]');
      if (link) showTab(hash, link);
    })();
  </script>
</body>
</html>`;
};

module.exports = {
  showSettings,
  updateGeneralSettings,
  updateNotificationSettings,
  updateDashboardSettings,
  getSettingsAPI,
};
