// public/js/kanban.js
// Kanban board drag & drop and task management

'use strict';

let draggedCard = null;
let currentEditId = null;

// ─── Drag & Drop ──────────────────────────────────────────────────────────────

function handleDragStart(event) {
  draggedCard = event.currentTarget;
  draggedCard.classList.add('dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedCard.dataset.id);
}

document.addEventListener('dragend', () => {
  if (draggedCard) {
    draggedCard.classList.remove('dragging');
    draggedCard = null;
  }
  document.querySelectorAll('.column-body').forEach(col => col.classList.remove('drag-over'));
});

function handleDrop(event, newStatus) {
  event.preventDefault();
  document.querySelectorAll('.column-body').forEach(col => col.classList.remove('drag-over'));

  const taskId = event.dataTransfer.getData('text/plain');
  if (!taskId || !draggedCard) return;

  const oldStatus = draggedCard.dataset.status;
  if (oldStatus === newStatus) return;

  // Optimistic UI: move card
  const targetColumn = document.getElementById(`col-${newStatus}`);
  const addBtn = targetColumn.querySelector('.add-task-btn');
  targetColumn.insertBefore(draggedCard, addBtn);
  draggedCard.dataset.status = newStatus;

  // Update column counts
  updateColumnCounts();

  // Persist to server
  API.patch(`/api/kanban/tasks/${taskId}/move`, { status: newStatus })
    .then(() => { Toast.success('Task moved successfully'); })
    .catch(err => {
      Toast.error('Failed to move task: ' + err.message);
      // Revert: move back to old column
      const oldColumn = document.getElementById(`col-${oldStatus}`);
      const oldAddBtn = oldColumn.querySelector('.add-task-btn');
      oldColumn.insertBefore(draggedCard, oldAddBtn);
      draggedCard.dataset.status = oldStatus;
      updateColumnCounts();
    });
}

// Column drag-over highlight
document.querySelectorAll('.column-body').forEach(col => {
  col.addEventListener('dragover', (e) => {
    e.preventDefault();
    col.classList.add('drag-over');
  });
  col.addEventListener('dragleave', (e) => {
    if (!col.contains(e.relatedTarget)) {
      col.classList.remove('drag-over');
    }
  });
});

// ─── Column Count Updates ─────────────────────────────────────────────────────

function updateColumnCounts() {
  ['backlog', 'todo', 'in-progress', 'done'].forEach(status => {
    const col = document.getElementById(`col-${status}`);
    const count = col ? col.querySelectorAll('.task-card').length : 0;
    const countEl = document.querySelector(`.kanban-column[data-status="${status}"] .column-count`);
    if (countEl) countEl.textContent = count;
  });

  // Update progress bar
  const total = document.querySelectorAll('.task-card').length;
  const done = document.querySelectorAll('[data-status="done"] .task-card').length;
  const pct = total > 0 ? Math.round(done / total * 100) : 0;
  const bar = document.querySelector('.progress-bar');
  if (bar) bar.style.width = `${pct}%`;

  const subtitle = document.querySelector('.page-header .text-muted');
  if (subtitle) subtitle.textContent = `${done}/${total} tasks completed`;
}

// ─── Task Modal ───────────────────────────────────────────────────────────────

function openTaskModal(defaultStatus = 'todo') {
  currentEditId = null;
  document.getElementById('modalTitle').textContent = 'New Task';
  document.getElementById('taskId').value = '';
  document.getElementById('taskTitle').value = '';
  document.getElementById('taskDescription').value = '';
  document.getElementById('taskStatus').value = defaultStatus;
  document.getElementById('taskPriority').value = 'medium';
  document.getElementById('taskCategory').value = 'Other';
  document.getElementById('taskDevice').value = '';
  document.getElementById('taskDueDate').value = '';
  document.getElementById('taskSavings').value = '0';
  document.getElementById('deleteTaskBtn').style.display = 'none';

  document.getElementById('taskModal').style.display = 'flex';
  setTimeout(() => document.getElementById('taskTitle').focus(), 100);
}

function closeTaskModal() {
  document.getElementById('taskModal').style.display = 'none';
  currentEditId = null;
}

function openEditModal(task) {
  currentEditId = task._id;
  document.getElementById('modalTitle').textContent = 'Edit Task';
  document.getElementById('taskId').value = task._id;
  document.getElementById('taskTitle').value = task.title || '';
  document.getElementById('taskDescription').value = task.description || '';
  document.getElementById('taskStatus').value = task.status || 'todo';
  document.getElementById('taskPriority').value = task.priority || 'medium';
  document.getElementById('taskCategory').value = task.category || 'Other';
  document.getElementById('taskDevice').value = task.device || '';
  document.getElementById('taskDueDate').value = task.dueDate || '';
  document.getElementById('taskSavings').value = task.estimatedSavings || 0;
  document.getElementById('deleteTaskBtn').style.display = 'inline-flex';

  document.getElementById('taskModal').style.display = 'flex';
}

// Close on overlay click
document.getElementById('taskModal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('taskModal')) closeTaskModal();
});

// Close on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeTaskModal();
});

// ─── Save Task ────────────────────────────────────────────────────────────────

async function saveTask() {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) {
    Toast.error('Task title is required');
    document.getElementById('taskTitle').focus();
    return;
  }

  const taskData = {
    title,
    description: document.getElementById('taskDescription').value.trim(),
    status: document.getElementById('taskStatus').value,
    priority: document.getElementById('taskPriority').value,
    category: document.getElementById('taskCategory').value,
    device: document.getElementById('taskDevice').value || null,
    dueDate: document.getElementById('taskDueDate').value || null,
    estimatedSavings: parseFloat(document.getElementById('taskSavings').value) || 0,
  };

  try {
    if (currentEditId) {
      // Update existing task
      const res = await API.patch(`/api/kanban/tasks/${currentEditId}`, taskData);
      Toast.success('Task updated');
      closeTaskModal();
      // Reload page to reflect changes (simple approach)
      window.location.reload();
    } else {
      // Create new task
      const res = await API.post('/api/kanban/tasks', taskData);
      const task = res.data;
      Toast.success('Task created');
      closeTaskModal();
      addTaskCardToDOM(task);
      updateColumnCounts();
    }
  } catch (err) {
    Toast.error('Failed to save task: ' + err.message);
  }
}

// ─── Delete Task ──────────────────────────────────────────────────────────────

async function deleteCurrentTask() {
  if (!currentEditId) return;
  if (!confirm('Are you sure you want to delete this task?')) return;

  try {
    await API.delete(`/api/kanban/tasks/${currentEditId}`);
    Toast.success('Task deleted');
    closeTaskModal();
    const card = document.querySelector(`.task-card[data-id="${currentEditId}"]`);
    if (card) {
      card.style.animation = 'fadeOut 0.3s ease forwards';
      setTimeout(() => { card.remove(); updateColumnCounts(); }, 300);
    }
  } catch (err) {
    Toast.error('Failed to delete: ' + err.message);
  }
}

// ─── Add Task to DOM ─────────────────────────────────────────────────────────

const PRIORITY_COLORS = { low: '#22c55e', medium: '#f59e0b', high: '#ef4444', critical: '#7c3aed' };

function addTaskCardToDOM(task) {
  const col = document.getElementById(`col-${task.status}`);
  if (!col) return;

  const dueDateStr = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : null;
  const card = document.createElement('div');
  card.className = 'task-card';
  card.dataset.id = task._id;
  card.dataset.status = task.status;
  card.draggable = true;
  card.addEventListener('dragstart', handleDragStart);

  const taskJson = JSON.stringify({
    _id: task._id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    category: task.category,
    device: task.device?._id || '',
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
    estimatedSavings: task.estimatedSavings,
  }).replace(/"/g, '&quot;');

  card.setAttribute('onclick', `openEditModal(${taskJson})`);
  card.innerHTML = `
    <div class="task-card-header">
      <span class="task-priority" style="background:${PRIORITY_COLORS[task.priority] || '#64748b'}">${task.priority}</span>
      <span class="task-category">${task.category}</span>
    </div>
    <h4 class="task-title">${task.title}</h4>
    ${task.description ? `<p class="task-desc">${task.description.substring(0, 100)}</p>` : ''}
    <div class="task-meta">
      ${dueDateStr ? `<span class="task-due">📅 ${dueDateStr}</span>` : ''}
      ${task.estimatedSavings > 0 ? `<span class="task-savings">💡 ${task.estimatedSavings} kWh/mo</span>` : ''}
    </div>
  `;

  const addBtn = col.querySelector('.add-task-btn');
  col.insertBefore(card, addBtn);
  card.style.animation = 'slideUp 0.25s ease';
}

// Add fadeOut animation
const ks = document.createElement('style');
ks.textContent = `@keyframes fadeOut { to { opacity: 0; transform: scale(0.9); } }`;
document.head.appendChild(ks);

// Expose globally
window.openTaskModal = openTaskModal;
window.closeTaskModal = closeTaskModal;
window.openEditModal = openEditModal;
window.saveTask = saveTask;
window.deleteCurrentTask = deleteCurrentTask;
window.handleDragStart = handleDragStart;
window.handleDrop = handleDrop;
