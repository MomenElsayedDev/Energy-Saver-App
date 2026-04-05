// routes/kanban.js
const express = require('express');
const router = express.Router();
const {
  showKanban, createTask, updateTask, deleteTask, moveTask, getTasksAPI,
} = require('../controllers/kanbanController');
const { requireAuth, requireAuthAPI } = require('../middleware/auth');
const { kanbanValidation, validate } = require('../middleware/validate');

// Page route
router.get('/', requireAuth, showKanban);

// API routes (mounted under /api by app.js)
router.get('/kanban/tasks', requireAuthAPI, getTasksAPI);
router.post('/kanban/tasks', requireAuthAPI, kanbanValidation.create, validate, createTask);
router.patch('/kanban/tasks/:id', requireAuthAPI, updateTask);
router.patch('/kanban/tasks/:id/move', requireAuthAPI, moveTask);
router.delete('/kanban/tasks/:id', requireAuthAPI, deleteTask);

module.exports = router;
