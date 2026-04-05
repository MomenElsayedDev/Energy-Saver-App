// controllers/deviceController.js
// CRUD operations for energy devices

const Device = require('../model/Device');
const { renderNavbar } = require('./authController');

const DEVICE_ICONS = {
  HVAC: '❄️', Lighting: '💡', Appliances: '🍳', Electronics: '📺',
  'EV Charging': '🔋', 'Water Heating': '🚿', Cooking: '🔥', Other: '⚡'
};

/**
 * GET /devices - List all devices
 */
const listDevices = async (req, res) => {
  try {
    const user = res.locals.user;
    if (!user) return res.redirect('/auth/login');
    const { category, status, sort = '-createdAt' } = req.query;

    const filter = { user: req.session.userId };
    if (category) filter.category = category;
    if (status) filter.kanbanStatus = status;

    const devices = await Device.find(filter).sort(sort).lean();

    // Calculate totals
    const totalMonthlyKwh = devices.reduce((sum, d) => sum + (d.monthlyKwh || 0), 0);
    const totalMonthlyCost = devices.reduce((sum, d) => sum + (d.monthlyCost || 0), 0);

    const errors = req.session.formErrors || [];
    delete req.session.formErrors;

    res.send(renderDeviceList(user, devices, { totalMonthlyKwh, totalMonthlyCost, errors, filter }));
  } catch (err) {
    console.error('List devices error:', err);
    res.redirect('/dashboard');
  }
};

/**
 * GET /devices/new - Show create device form
 */
const showCreateDevice = (req, res) => {
  const user = res.locals.user;
  const errors = req.session.formErrors || [];
  const formData = req.session.formData || {};
  delete req.session.formErrors;
  delete req.session.formData;

  res.send(renderDeviceForm(user, null, { errors, formData }));
};

/**
 * POST /devices - Create new device
 */
const createDevice = async (req, res) => {
  try {
    const { name, category, wattage, dailyUsageHours, location, isSmart, kanbanStatus, kanbanPriority, kanbanNotes } = req.body;

    const device = await Device.create({
      user: req.session.userId,
      name, category, wattage: parseFloat(wattage),
      dailyUsageHours: parseFloat(dailyUsageHours) || 0,
      location: location || 'Unknown',
      isSmart: isSmart === 'on',
      kanbanStatus: kanbanStatus || 'todo',
      kanbanPriority: kanbanPriority || 'medium',
      kanbanNotes: kanbanNotes || '',
      icon: DEVICE_ICONS[category] || '⚡',
    });

    res.redirect('/devices?success=Device added successfully');
  } catch (err) {
    console.error('Create device error:', err);
    req.session.formErrors = [{ msg: err.message }];
    req.session.formData = req.body;
    res.redirect('/devices/new');
  }
};

/**
 * GET /devices/:id/edit - Show edit device form
 */
const showEditDevice = async (req, res) => {
  try {
    const user = res.locals.user;
    const device = await Device.findOne({ _id: req.params.id, user: req.session.userId }).lean();
    if (!device) return res.redirect('/devices');

    const errors = req.session.formErrors || [];
    delete req.session.formErrors;

    res.send(renderDeviceForm(user, device, { errors }));
  } catch (err) {
    res.redirect('/devices');
  }
};

/**
 * POST /devices/:id/edit - Update device
 */
const updateDevice = async (req, res) => {
  try {
    const { name, category, wattage, dailyUsageHours, location, status, isSmart, kanbanStatus, kanbanPriority, kanbanNotes } = req.body;

    const device = await Device.findOneAndUpdate(
      { _id: req.params.id, user: req.session.userId },
      {
        name, category, wattage: parseFloat(wattage),
        dailyUsageHours: parseFloat(dailyUsageHours) || 0,
        location: location || 'Unknown',
        status: status || 'off',
        isSmart: isSmart === 'on',
        kanbanStatus: kanbanStatus || 'todo',
        kanbanPriority: kanbanPriority || 'medium',
        kanbanNotes: kanbanNotes || '',
        icon: DEVICE_ICONS[category] || '⚡',
      },
      { new: true, runValidators: true }
    );

    if (!device) return res.redirect('/devices');
    res.redirect('/devices?success=Device updated successfully');
  } catch (err) {
    console.error('Update device error:', err);
    req.session.formErrors = [{ msg: err.message }];
    res.redirect(`/devices/${req.params.id}/edit`);
  }
};

/**
 * POST /devices/:id/delete - Delete device
 */
const deleteDevice = async (req, res) => {
  try {
    await Device.findOneAndDelete({ _id: req.params.id, user: req.session.userId });
    res.redirect('/devices?success=Device deleted');
  } catch (err) {
    res.redirect('/devices');
  }
};

/**
 * GET /api/devices - JSON list for API consumers
 */
const getDevicesAPI = async (req, res) => {
  try {
    const devices = await Device.find({ user: req.session.userId }).lean();
    res.json({ success: true, data: devices });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * PATCH /api/devices/:id/status - Toggle device status
 */
const updateDeviceStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const device = await Device.findOneAndUpdate(
      { _id: req.params.id, user: req.session.userId },
      { status },
      { new: true }
    );
    if (!device) return res.status(404).json({ success: false, error: 'Device not found' });
    res.json({ success: true, data: device });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── HTML Renderers ──────────────────────────────────────────────────────────

const renderDeviceList = (user, devices, { totalMonthlyKwh, totalMonthlyCost, errors, filter }) => {
  const categoryOptions = ['HVAC', 'Lighting', 'Appliances', 'Electronics', 'EV Charging', 'Water Heating', 'Cooking', 'Other'];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Devices — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="/css/devices.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container">
    <div class="page-header">
      <div>
        <h1>🔌 Devices</h1>
        <p class="text-muted">Manage your energy-consuming devices</p>
      </div>
      <a href="/devices/new" class="btn btn-primary">+ Add Device</a>
    </div>

    ${errors.length > 0 ? `<div class="alert alert-error">${errors.map(e => e.msg).join('<br>')}</div>` : ''}

    <!-- Summary Bar -->
    <div class="device-summary">
      <div class="summary-item">
        <span class="summary-label">Total Devices</span>
        <span class="summary-value">${devices.length}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">Est. Monthly Usage</span>
        <span class="summary-value">${totalMonthlyKwh.toFixed(1)} kWh</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">Est. Monthly Cost</span>
        <span class="summary-value">$${totalMonthlyCost.toFixed(2)}</span>
      </div>
    </div>

    <!-- Filters -->
    <div class="filter-bar">
      <form method="GET" class="filter-form">
        <select name="category" onchange="this.form.submit()">
          <option value="">All Categories</option>
          ${categoryOptions.map(c => `<option value="${c}" ${filter.category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
        <select name="status" onchange="this.form.submit()">
          <option value="">All Statuses</option>
          <option value="todo" ${filter.kanbanStatus === 'todo' ? 'selected' : ''}>To Do</option>
          <option value="in-progress" ${filter.kanbanStatus === 'in-progress' ? 'selected' : ''}>In Progress</option>
          <option value="done" ${filter.kanbanStatus === 'done' ? 'selected' : ''}>Done</option>
        </select>
        ${filter.category || filter.kanbanStatus ? '<a href="/devices" class="btn btn-sm btn-outline">Clear</a>' : ''}
      </form>
    </div>

    <!-- Device Grid -->
    ${devices.length === 0 ? `
    <div class="empty-state">
      <div class="empty-icon">🔌</div>
      <h3>No devices yet</h3>
      <p>Add your first device to start tracking energy consumption</p>
      <a href="/devices/new" class="btn btn-primary">Add Device</a>
    </div>` : `
    <div class="device-grid">
      ${devices.map(d => `
      <div class="device-card" data-id="${d._id}">
        <div class="device-card-header">
          <div class="device-icon">${d.icon}</div>
          <div class="device-badges">
            <span class="badge badge-${d.kanbanPriority}">${d.kanbanPriority}</span>
            ${d.isSmart ? '<span class="badge badge-smart">Smart</span>' : ''}
          </div>
        </div>
        <h3 class="device-name">${d.name}</h3>
        <div class="device-meta">
          <span>📍 ${d.location}</span>
          <span>🏷 ${d.category}</span>
        </div>
        <div class="device-stats">
          <div class="device-stat">
            <span class="stat-label">Power</span>
            <span class="stat-val">${d.wattage}W</span>
          </div>
          <div class="device-stat">
            <span class="stat-label">Daily Use</span>
            <span class="stat-val">${d.dailyUsageHours}h</span>
          </div>
          <div class="device-stat">
            <span class="stat-label">Monthly</span>
            <span class="stat-val">${(d.monthlyKwh || 0).toFixed(1)} kWh</span>
          </div>
        </div>
        <div class="device-status">
          <span class="status-dot status-${d.status}"></span>
          <span>${d.status}</span>
        </div>
        <div class="device-actions">
          <a href="/devices/${d._id}/edit" class="btn btn-sm btn-outline">Edit</a>
          <form action="/devices/${d._id}/delete" method="POST" onsubmit="return confirm('Delete this device?')">
            <button type="submit" class="btn btn-sm btn-danger">Delete</button>
          </form>
        </div>
      </div>`).join('')}
    </div>`}
  </div>
  <script src="/js/main.js"></script>
</body>
</html>`;
};

const renderDeviceForm = (user, device, { errors = [], formData = {} }) => {
  const isEdit = !!device;
  const d = device || formData;
  const categories = ['HVAC', 'Lighting', 'Appliances', 'Electronics', 'EV Charging', 'Water Heating', 'Cooking', 'Other'];
  const kanbanStatuses = ['backlog', 'todo', 'in-progress', 'done'];
  const priorities = ['low', 'medium', 'high', 'critical'];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEdit ? 'Edit' : 'Add'} Device — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container">
    <div class="page-header">
      <div>
        <a href="/devices" class="back-link">← Back to Devices</a>
        <h1>${isEdit ? 'Edit Device' : 'Add New Device'}</h1>
      </div>
    </div>
    
    ${errors.length > 0 ? `<div class="alert alert-error">${errors.map(e => e.msg).join('<br>')}</div>` : ''}
    
    <div class="card" style="max-width:700px">
      <form action="${isEdit ? `/devices/${device._id}/edit` : '/devices'}" method="POST">
        <div class="form-grid">
          <div class="form-group">
            <label>Device Name *</label>
            <input type="text" name="name" value="${d.name || ''}" placeholder="e.g. Living Room AC" required>
          </div>
          <div class="form-group">
            <label>Category *</label>
            <select name="category" required>
              ${categories.map(c => `<option value="${c}" ${d.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Wattage (W) *</label>
            <input type="number" name="wattage" value="${d.wattage || ''}" placeholder="e.g. 1500" min="0" step="0.1" required>
          </div>
          <div class="form-group">
            <label>Daily Usage (hours)</label>
            <input type="number" name="dailyUsageHours" value="${d.dailyUsageHours || 0}" min="0" max="24" step="0.5">
          </div>
          <div class="form-group">
            <label>Location / Room</label>
            <input type="text" name="location" value="${d.location || ''}" placeholder="e.g. Living Room">
          </div>
          ${isEdit ? `
          <div class="form-group">
            <label>Status</label>
            <select name="status">
              ${['on', 'off', 'standby', 'maintenance'].map(s => `<option value="${s}" ${d.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>` : ''}
        </div>
        
        <hr style="margin:1.5rem 0;border-color:var(--border)">
        <h3>Kanban Settings</h3>
        <div class="form-grid">
          <div class="form-group">
            <label>Board Status</label>
            <select name="kanbanStatus">
              ${kanbanStatuses.map(s => `<option value="${s}" ${d.kanbanStatus === s ? 'selected' : ''}>${s.replace('-', ' ')}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Priority</label>
            <select name="kanbanPriority">
              ${priorities.map(p => `<option value="${p}" ${d.kanbanPriority === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Notes</label>
          <textarea name="kanbanNotes" rows="3" placeholder="Additional notes...">${d.kanbanNotes || ''}</textarea>
        </div>
        
        <div class="form-group">
          <label class="checkbox-label">
            <input type="checkbox" name="isSmart" ${d.isSmart ? 'checked' : ''}>
            Smart device (has remote/app control)
          </label>
        </div>
        
        <div class="form-actions">
          <a href="/devices" class="btn btn-outline">Cancel</a>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Device'}</button>
        </div>
      </form>
    </div>
  </div>
  <script src="/js/main.js"></script>
</body>
</html>`;
};

module.exports = {
  listDevices, showCreateDevice, createDevice,
  showEditDevice, updateDevice, deleteDevice,
  getDevicesAPI, updateDeviceStatus,
};
