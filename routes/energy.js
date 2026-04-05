// routes/energy.js
const express = require('express');
const router = express.Router();
const {
  listEntries, showCreateEntry, createEntry,
  showEditEntry, updateEntry, deleteEntry, getEntriesAPI,
} = require('../controllers/energyController');
const { requireAuth, requireAuthAPI } = require('../middleware/auth');
const { energyValidation, validate } = require('../middleware/validate');

// Page routes
router.get('/', requireAuth, listEntries);
router.get('/new', requireAuth, showCreateEntry);
router.post('/', requireAuth, energyValidation.create, validate, createEntry);
router.get('/:id/edit', requireAuth, showEditEntry);
router.post('/:id/edit', requireAuth, energyValidation.create, validate, updateEntry);
router.post('/:id/delete', requireAuth, deleteEntry);

// API routes (mounted under /api by app.js)
router.get('/energy', requireAuthAPI, getEntriesAPI);

module.exports = router;
