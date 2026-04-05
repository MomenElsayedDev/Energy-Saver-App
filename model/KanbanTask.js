// model/KanbanTask.js
// Kanban board tasks for energy-related activities and device management

const mongoose = require('mongoose');

const kanbanTaskSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  device: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
    default: null,
  },
  title: {
    type: String,
    required: [true, 'Task title is required'],
    trim: true,
    maxlength: [150, 'Title cannot exceed 150 characters'],
  },
  description: {
    type: String,
    default: '',
    maxlength: [1000, 'Description cannot exceed 1000 characters'],
  },
  status: {
    type: String,
    enum: ['backlog', 'todo', 'in-progress', 'done'],
    default: 'todo',
    index: true,
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium',
  },
  category: {
    type: String,
    enum: [
      'Maintenance', 'Upgrade', 'Inspection', 'Replacement',
      'Optimization', 'Installation', 'Audit', 'Other'
    ],
    default: 'Other',
  },
  tags: [{
    type: String,
    trim: true,
  }],
  assignee: {
    type: String,
    default: 'Self',
  },
  dueDate: {
    type: Date,
    default: null,
  },
  completedAt: {
    type: Date,
    default: null,
  },
  estimatedSavings: {
    type: Number,
    default: 0, // kWh per month savings if task is completed
  },
  actualSavings: {
    type: Number,
    default: 0,
  },
  order: {
    type: Number,
    default: 0,
  },
  checklist: [{
    text: { type: String, required: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  }],
  attachments: [{
    name: String,
    url: String,
    type: String,
  }],
  comments: [{
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  }],
}, {
  timestamps: true,
});

// Auto-set completedAt when status changes to done
kanbanTaskSchema.pre('save', function (next) {
  if (this.isModified('status')) {
    if (this.status === 'done' && !this.completedAt) {
      this.completedAt = new Date();
    } else if (this.status !== 'done') {
      this.completedAt = null;
    }
  }
  next();
});

// Virtual: is overdue?
kanbanTaskSchema.virtual('isOverdue').get(function () {
  if (!this.dueDate || this.status === 'done') return false;
  return new Date() > this.dueDate;
});

// Virtual: checklist progress
kanbanTaskSchema.virtual('checklistProgress').get(function () {
  if (!this.checklist.length) return 0;
  const done = this.checklist.filter(c => c.completed).length;
  return Math.round((done / this.checklist.length) * 100);
});

kanbanTaskSchema.set('toJSON', { virtuals: true });
kanbanTaskSchema.index({ user: 1, status: 1, order: 1 });

module.exports = mongoose.model('KanbanTask', kanbanTaskSchema);
