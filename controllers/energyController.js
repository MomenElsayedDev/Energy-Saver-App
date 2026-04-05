// controllers/energyController.js
// CRUD operations for energy log entries

const EnergyEntry = require('../model/EnergyEntry');
const Device = require('../model/Device');
const User = require('../model/User');
const { calculateCost } = require('../service/energyService');
const { renderNavbar } = require('./authController');

/**
 * GET /energy - List energy entries with filters
 */
const listEntries = async (req, res) => {
  try {
    const user = res.locals.user;
    if (!user) return res.redirect('/auth/login');
    const { category, period = '30', page = 1 } = req.query;
    const limit = 20;
    const skip = (page - 1) * limit;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const filter = { user: req.session.userId, date: { $gte: startDate } };
    if (category) filter.category = category;

    const [entries, total] = await Promise.all([
      EnergyEntry.find(filter).sort({ date: -1 }).skip(skip).limit(limit)
        .populate('device', 'name icon').lean(),
      EnergyEntry.countDocuments(filter),
    ]);

    const totals = await EnergyEntry.aggregate([
      { $match: filter },
      { $group: { _id: null, totalKwh: { $sum: '$kwh' }, totalCost: { $sum: '$cost' }, totalCarbon: { $sum: '$carbonKg' } } },
    ]);

    const success = req.query.success || null;

    res.send(renderEntryList(user, entries, {
      totals: totals[0] || { totalKwh: 0, totalCost: 0, totalCarbon: 0 },
      total, page: parseInt(page), limit, period, category, success
    }));
  } catch (err) {
    console.error('List entries error:', err);
    res.redirect('/dashboard');
  }
};

/**
 * GET /energy/new - Show create entry form
 */
const showCreateEntry = async (req, res) => {
  try {
    const user = res.locals.user;
    const devices = await Device.find({ user: req.session.userId, isActive: true }).lean();
    const errors = req.session.formErrors || [];
    const formData = req.session.formData || {};
    delete req.session.formErrors;
    delete req.session.formData;

    res.send(renderEntryForm(user, null, devices, { errors, formData }));
  } catch (err) {
    res.redirect('/energy');
  }
};

/**
 * POST /energy - Create energy entry
 */
const createEntry = async (req, res) => {
  try {
    const userData = await User.findById(req.session.userId).lean();
    const rate = userData.settings?.electricityRate || 0.12;
    const { date, kwh, category, device, notes, source } = req.body;

    const entry = await EnergyEntry.create({
      user: req.session.userId,
      date: new Date(date),
      kwh: parseFloat(kwh),
      cost: calculateCost(parseFloat(kwh), rate),
      category: category || 'Total',
      device: device || null,
      notes: notes || '',
      source: source || 'manual',
    });

    res.redirect('/energy?success=Energy entry logged successfully');
  } catch (err) {
    console.error('Create entry error:', err);
    req.session.formErrors = [{ msg: err.message }];
    req.session.formData = req.body;
    res.redirect('/energy/new');
  }
};

/**
 * GET /energy/:id/edit - Show edit form
 */
const showEditEntry = async (req, res) => {
  try {
    const user = res.locals.user;
    const [entry, devices] = await Promise.all([
      EnergyEntry.findOne({ _id: req.params.id, user: req.session.userId }).lean(),
      Device.find({ user: req.session.userId, isActive: true }).lean(),
    ]);
    if (!entry) return res.redirect('/energy');

    res.send(renderEntryForm(user, entry, devices, { errors: [], formData: {} }));
  } catch (err) {
    res.redirect('/energy');
  }
};

/**
 * POST /energy/:id/edit - Update energy entry
 */
const updateEntry = async (req, res) => {
  try {
    const userData = await User.findById(req.session.userId).lean();
    const rate = userData.settings?.electricityRate || 0.12;
    const { date, kwh, category, device, notes } = req.body;

    await EnergyEntry.findOneAndUpdate(
      { _id: req.params.id, user: req.session.userId },
      {
        date: new Date(date),
        kwh: parseFloat(kwh),
        cost: calculateCost(parseFloat(kwh), rate),
        category: category || 'Total',
        device: device || null,
        notes: notes || '',
      },
      { runValidators: true }
    );

    res.redirect('/energy?success=Entry updated');
  } catch (err) {
    console.error('Update entry error:', err);
    req.session.formErrors = [{ msg: err.message }];
    res.redirect(`/energy/${req.params.id}/edit`);
  }
};

/**
 * POST /energy/:id/delete - Delete energy entry
 */
const deleteEntry = async (req, res) => {
  try {
    await EnergyEntry.findOneAndDelete({ _id: req.params.id, user: req.session.userId });
    res.redirect('/energy?success=Entry deleted');
  } catch (err) {
    res.redirect('/energy');
  }
};

/**
 * GET /api/energy - JSON API
 */
const getEntriesAPI = async (req, res) => {
  try {
    const { limit = 50, startDate, endDate } = req.query;
    const filter = { user: req.session.userId };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }
    const entries = await EnergyEntry.find(filter).sort({ date: -1 }).limit(parseInt(limit)).lean();
    res.json({ success: true, data: entries });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── HTML Renderers ──────────────────────────────────────────────────────────

const renderEntryList = (user, entries, { totals, total, page, limit, period, category, success }) => {
  const pages = Math.ceil(total / limit);
  const categories = ['HVAC', 'Lighting', 'Appliances', 'Electronics', 'EV Charging', 'Water Heating', 'Cooking', 'Other', 'Total'];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Energy Log — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container">
    <div class="page-header">
      <div>
        <h1>📊 Energy Log</h1>
        <p class="text-muted">Track and manage your energy consumption entries</p>
      </div>
      <a href="/energy/new" class="btn btn-primary">+ Log Entry</a>
    </div>

    ${success ? `<div class="alert alert-success">${success}</div>` : ''}

    <!-- Summary -->
    <div class="device-summary">
      <div class="summary-item">
        <span class="summary-label">Total Entries</span>
        <span class="summary-value">${total}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">Total kWh</span>
        <span class="summary-value">${totals.totalKwh.toFixed(1)}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">Total Cost</span>
        <span class="summary-value">$${totals.totalCost.toFixed(2)}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">Carbon</span>
        <span class="summary-value">${totals.totalCarbon.toFixed(1)} kg CO₂</span>
      </div>
    </div>

    <!-- Filters -->
    <div class="filter-bar">
      <form method="GET" class="filter-form">
        <select name="period" onchange="this.form.submit()">
          <option value="7" ${period === '7' ? 'selected' : ''}>Last 7 days</option>
          <option value="30" ${period === '30' ? 'selected' : ''}>Last 30 days</option>
          <option value="90" ${period === '90' ? 'selected' : ''}>Last 3 months</option>
          <option value="365" ${period === '365' ? 'selected' : ''}>Last year</option>
        </select>
        <select name="category" onchange="this.form.submit()">
          <option value="">All Categories</option>
          ${categories.map(c => `<option value="${c}" ${category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </form>
    </div>

    <!-- Entries Table -->
    <div class="card">
      ${entries.length === 0 ? `
      <div class="empty-state">
        <div class="empty-icon">📊</div>
        <h3>No entries found</h3>
        <p>Start logging your energy consumption</p>
        <a href="/energy/new" class="btn btn-primary">Log First Entry</a>
      </div>` : `
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Category</th>
              <th>Device</th>
              <th>kWh</th>
              <th>Cost</th>
              <th>Carbon (kg)</th>
              <th>Source</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${entries.map(e => `
            <tr>
              <td>${new Date(e.date).toLocaleDateString()}</td>
              <td><span class="badge badge-category">${e.category}</span></td>
              <td>${e.device?.name || '—'}</td>
              <td><strong>${e.kwh.toFixed(2)}</strong></td>
              <td>$${e.cost.toFixed(2)}</td>
              <td>${e.carbonKg.toFixed(3)}</td>
              <td><span class="badge">${e.source}</span></td>
              <td>
                <a href="/energy/${e._id}/edit" class="btn btn-sm btn-outline">Edit</a>
                <form action="/energy/${e._id}/delete" method="POST" style="display:inline"
                  onsubmit="return confirm('Delete this entry?')">
                  <button type="submit" class="btn btn-sm btn-danger">Del</button>
                </form>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      
      ${pages > 1 ? `
      <div class="pagination">
        ${page > 1 ? `<a href="?page=${page - 1}&period=${period}&category=${category || ''}" class="btn btn-sm btn-outline">← Prev</a>` : ''}
        <span>Page ${page} of ${pages}</span>
        ${page < pages ? `<a href="?page=${page + 1}&period=${period}&category=${category || ''}" class="btn btn-sm btn-outline">Next →</a>` : ''}
      </div>` : ''}`}
    </div>
  </div>
  <script src="/js/main.js"></script>
</body>
</html>`;
};

const renderEntryForm = (user, entry, devices, { errors = [], formData = {} }) => {
  const isEdit = !!entry;
  const d = entry || formData;
  const dateValue = d.date ? new Date(d.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
  const categories = ['HVAC', 'Lighting', 'Appliances', 'Electronics', 'EV Charging', 'Water Heating', 'Cooking', 'Other', 'Total'];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEdit ? 'Edit' : 'Log'} Energy — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container">
    <div class="page-header">
      <div>
        <a href="/energy" class="back-link">← Back to Energy Log</a>
        <h1>${isEdit ? 'Edit Entry' : 'Log Energy Consumption'}</h1>
      </div>
    </div>
    
    ${errors.length > 0 ? `<div class="alert alert-error">${errors.map(e => e.msg).join('<br>')}</div>` : ''}
    
    <div class="card" style="max-width:600px">
      <form action="${isEdit ? `/energy/${entry._id}/edit` : '/energy'}" method="POST">
        <div class="form-grid">
          <div class="form-group">
            <label>Date *</label>
            <input type="date" name="date" value="${dateValue}" required>
          </div>
          <div class="form-group">
            <label>Energy Used (kWh) *</label>
            <input type="number" name="kwh" value="${d.kwh || ''}" placeholder="e.g. 12.5" 
              min="0" step="0.01" required>
          </div>
          <div class="form-group">
            <label>Category</label>
            <select name="category">
              ${categories.map(c => `<option value="${c}" ${(d.category || 'Total') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Device (optional)</label>
            <select name="device">
              <option value="">No specific device</option>
              ${devices.map(dev => `<option value="${dev._id}" ${d.device?.toString() === dev._id.toString() ? 'selected' : ''}>${dev.icon} ${dev.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Source</label>
            <select name="source">
              ${['manual', 'smart-meter', 'api', 'estimate'].map(s => `<option value="${s}" ${d.source === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Notes</label>
          <textarea name="notes" rows="3" placeholder="Optional notes...">${d.notes || ''}</textarea>
        </div>
        <div class="form-actions">
          <a href="/energy" class="btn btn-outline">Cancel</a>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Log Entry'}</button>
        </div>
      </form>
    </div>
  </div>
  <script src="/js/main.js"></script>
</body>
</html>`;
};

module.exports = {
  listEntries, showCreateEntry, createEntry,
  showEditEntry, updateEntry, deleteEntry, getEntriesAPI,
};
