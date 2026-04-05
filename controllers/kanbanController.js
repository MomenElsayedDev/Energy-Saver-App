// controllers/kanbanController.js
// Kanban board for energy task management

const KanbanTask = require('../model/KanbanTask');
const Device = require('../model/Device');
const { renderNavbar } = require('./authController');

const STATUSES = ['backlog', 'todo', 'in-progress', 'done'];
const STATUS_LABELS = { backlog: 'Backlog', todo: 'To Do', 'in-progress': 'In Progress', done: 'Done' };
const STATUS_COLORS = { backlog: '#64748b', todo: '#3b82f6', 'in-progress': '#f59e0b', done: '#22c55e' };
const PRIORITY_COLORS = { low: '#22c55e', medium: '#f59e0b', high: '#ef4444', critical: '#7c3aed' };

/**
 * GET /kanban - Show kanban board
 */
const showKanban = async (req, res) => {
  try {
    const user = res.locals.user;
    if (!user) return res.redirect('/auth/login');
    const devices = await Device.find({ user: req.session.userId, isActive: true })
      .select('name icon category').lean();

    const tasks = await KanbanTask.find({ user: req.session.userId })
      .sort({ order: 1, createdAt: -1 }).populate('device', 'name icon').lean();

    // Group tasks by status
    const columns = {};
    STATUSES.forEach(s => columns[s] = []);
    tasks.forEach(t => {
      if (columns[t.status]) columns[t.status].push(t);
    });

    const success = req.session.kanbanSuccess || null;
    delete req.session.kanbanSuccess;

    res.send(renderKanbanBoard(user, columns, devices, { success }));
  } catch (err) {
    console.error('Kanban error:', err);
    res.redirect('/dashboard');
  }
};

/**
 * POST /api/kanban/tasks - Create task (API)
 */
const createTask = async (req, res) => {
  try {
    const { title, description, status, priority, category, device, dueDate, estimatedSavings, assignee } = req.body;

    const task = await KanbanTask.create({
      user: req.session.userId,
      title, description: description || '',
      status: status || 'todo',
      priority: priority || 'medium',
      category: category || 'Other',
      device: device || null,
      dueDate: dueDate ? new Date(dueDate) : null,
      estimatedSavings: parseFloat(estimatedSavings) || 0,
      assignee: assignee || 'Self',
    });

    const populated = await task.populate('device', 'name icon');
    res.json({ success: true, data: populated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
};

/**
 * PATCH /api/kanban/tasks/:id - Update task (API - used for drag & drop)
 */
const updateTask = async (req, res) => {
  try {
    const task = await KanbanTask.findOneAndUpdate(
      { _id: req.params.id, user: req.session.userId },
      { $set: req.body },
      { new: true, runValidators: true }
    ).populate('device', 'name icon');

    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });
    res.json({ success: true, data: task });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
};

/**
 * DELETE /api/kanban/tasks/:id - Delete task (API)
 */
const deleteTask = async (req, res) => {
  try {
    await KanbanTask.findOneAndDelete({ _id: req.params.id, user: req.session.userId });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
};

/**
 * PATCH /api/kanban/tasks/:id/move - Move task to different column
 */
const moveTask = async (req, res) => {
  try {
    const { status, order } = req.body;
    const task = await KanbanTask.findOneAndUpdate(
      { _id: req.params.id, user: req.session.userId },
      { status, order: order || 0 },
      { new: true }
    );
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });
    res.json({ success: true, data: task });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/kanban/tasks - Get all tasks as JSON
 */
const getTasksAPI = async (req, res) => {
  try {
    const tasks = await KanbanTask.find({ user: req.session.userId })
      .sort({ status: 1, order: 1 }).populate('device', 'name icon').lean();
    res.json({ success: true, data: tasks });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── HTML Renderer ────────────────────────────────────────────────────────────

const renderKanbanBoard = (user, columns, devices, { success }) => {
  const totalTasks = Object.values(columns).flat().length;
  const doneTasks = columns.done.length;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Kanban Board — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="/css/kanban.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container page-container-wide">
    <div class="page-header">
      <div>
        <h1>📋 Kanban Board</h1>
        <p class="text-muted">${doneTasks}/${totalTasks} tasks completed</p>
      </div>
      <button class="btn btn-primary" onclick="openTaskModal()">+ New Task</button>
    </div>

    ${success ? `<div class="alert alert-success">${success}</div>` : ''}

    <!-- Progress Bar -->
    <div class="progress-bar-container">
      <div class="progress-bar" style="width:${totalTasks > 0 ? Math.round(doneTasks / totalTasks * 100) : 0}%"></div>
    </div>

    <!-- Kanban Columns -->
    <div class="kanban-board" id="kanbanBoard">
      ${STATUSES.map(status => `
      <div class="kanban-column" data-status="${status}">
        <div class="column-header" style="border-top-color:${STATUS_COLORS[status]}">
          <div class="column-title">
            <span class="column-dot" style="background:${STATUS_COLORS[status]}"></span>
            ${STATUS_LABELS[status]}
          </div>
          <span class="column-count">${columns[status].length}</span>
        </div>
        <div class="column-body" id="col-${status}" 
          ondragover="event.preventDefault()" 
          ondrop="handleDrop(event, '${status}')">
          ${columns[status].map(task => renderTaskCard(task)).join('')}
          <div class="add-task-btn" onclick="openTaskModal('${status}')">
            <span>+</span> Add task
          </div>
        </div>
      </div>`).join('')}
    </div>
  </div>

  <!-- Task Modal -->
  <div class="modal-overlay" id="taskModal" style="display:none">
    <div class="modal">
      <div class="modal-header">
        <h3 id="modalTitle">New Task</h3>
        <button class="modal-close" onclick="closeTaskModal()">×</button>
      </div>
      <div class="modal-body">
        <form id="taskForm">
          <input type="hidden" id="taskId" value="">
          <div class="form-group">
            <label>Title *</label>
            <input type="text" id="taskTitle" placeholder="e.g. Replace HVAC filter" required>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label>Status</label>
              <select id="taskStatus">
                ${STATUSES.map(s => `<option value="${s}">${STATUS_LABELS[s]}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Priority</label>
              <select id="taskPriority">
                <option value="low">Low</option>
                <option value="medium" selected>Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div class="form-group">
              <label>Category</label>
              <select id="taskCategory">
                ${['Maintenance', 'Upgrade', 'Inspection', 'Replacement', 'Optimization', 'Installation', 'Audit', 'Other']
      .map(c => `<option value="${c}">${c}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Due Date</label>
              <input type="date" id="taskDueDate">
            </div>
          </div>
          <div class="form-group">
            <label>Device (optional)</label>
            <select id="taskDevice">
              <option value="">No specific device</option>
              ${devices.map(d => `<option value="${d._id}">${d.icon} ${d.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Est. Monthly Savings (kWh)</label>
            <input type="number" id="taskSavings" value="0" min="0" step="0.1">
          </div>
          <div class="form-group">
            <label>Description</label>
            <textarea id="taskDescription" rows="3" placeholder="Task details..."></textarea>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline" onclick="closeTaskModal()">Cancel</button>
            <button type="button" class="btn btn-danger" id="deleteTaskBtn" style="display:none" onclick="deleteCurrentTask()">Delete</button>
            <button type="button" class="btn btn-primary" onclick="saveTask()">Save Task</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <script src="/js/main.js"></script>
  <script src="/js/kanban.js"></script>
</body>
</html>`;
};

const renderTaskCard = (task) => {
  const isOverdue = task.dueDate && new Date() > new Date(task.dueDate) && task.status !== 'done';
  const dueDateStr = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : null;

  return `
<div class="task-card" 
  data-id="${task._id}"
  data-status="${task.status}"
  draggable="true"
  ondragstart="handleDragStart(event)"
  onclick="openEditModal(${JSON.stringify({
    _id: task._id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    category: task.category,
    device: task.device?._id || '',
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
    estimatedSavings: task.estimatedSavings,
  }).replace(/"/g, '&quot;')})">
  <div class="task-card-header">
    <span class="task-priority" style="background:${PRIORITY_COLORS[task.priority] || '#64748b'}">${task.priority}</span>
    <span class="task-category">${task.category}</span>
  </div>
  <h4 class="task-title">${task.title}</h4>
  ${task.description ? `<p class="task-desc">${task.description.substring(0, 100)}${task.description.length > 100 ? '...' : ''}</p>` : ''}
  <div class="task-meta">
    ${task.device ? `<span class="task-device">${task.device.icon || '⚡'} ${task.device.name}</span>` : ''}
    ${dueDateStr ? `<span class="task-due ${isOverdue ? 'overdue' : ''}">📅 ${dueDateStr}</span>` : ''}
    ${task.estimatedSavings > 0 ? `<span class="task-savings">💡 ${task.estimatedSavings} kWh/mo</span>` : ''}
  </div>
</div>`;
};

module.exports = {
  showKanban, createTask, updateTask, deleteTask, moveTask, getTasksAPI,
};
