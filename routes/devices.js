// routes/devices.js
const express = require('express');
const router = express.Router();
const {
  listDevices, showCreateDevice, createDevice,
  showEditDevice, updateDevice, deleteDevice,
  getDevicesAPI, updateDeviceStatus,
} = require('../controllers/deviceController');
const { requireAuth, requireAuthAPI } = require('../middleware/auth');
const { deviceValidation, validate } = require('../middleware/validate');

// Page routes
router.get('/', requireAuth, listDevices);
router.get('/new', requireAuth, showCreateDevice);
router.post('/', requireAuth, deviceValidation.create, validate, createDevice);
router.get('/:id/edit', requireAuth, showEditDevice);
router.post('/:id/edit', requireAuth, deviceValidation.update, validate, updateDevice);
router.post('/:id/delete', requireAuth, deleteDevice);

// API routes (mounted under /api by app.js)
router.get('/devices', requireAuthAPI, getDevicesAPI);
router.patch('/devices/:id/status', requireAuthAPI, updateDeviceStatus);

module.exports = router;
