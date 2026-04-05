// model/Device.js
// Device schema for tracking energy-consuming appliances

const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Device name is required'],
    trim: true,
    maxlength: [100, 'Device name cannot exceed 100 characters'],
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: [
      'HVAC', 'Lighting', 'Appliances', 'Electronics',
      'EV Charging', 'Water Heating', 'Cooking', 'Other'
    ],
  },
  icon: {
    type: String,
    default: '⚡',
  },
  location: {
    type: String,
    trim: true,
    default: 'Unknown',
  },
  wattage: {
    type: Number,
    required: [true, 'Wattage is required'],
    min: [0, 'Wattage cannot be negative'],
  },
  dailyUsageHours: {
    type: Number,
    default: 0,
    min: 0,
    max: 24,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  status: {
    type: String,
    enum: ['on', 'off', 'standby', 'maintenance'],
    default: 'off',
  },
  // Kanban board status
  kanbanStatus: {
    type: String,
    enum: ['backlog', 'todo', 'in-progress', 'done'],
    default: 'todo',
  },
  kanbanPriority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium',
  },
  kanbanNotes: {
    type: String,
    default: '',
    maxlength: 500,
  },
  tags: [{
    type: String,
    trim: true,
  }],
  // Calculated fields
  monthlyKwh: {
    type: Number,
    default: 0,
  },
  monthlyCost: {
    type: Number,
    default: 0,
  },
  // Smart device integration
  isSmart: {
    type: Boolean,
    default: false,
  },
  macAddress: {
    type: String,
    default: null,
  },
  installDate: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

// Calculate monthly consumption before save
deviceSchema.pre('save', function (next) {
  // Monthly kWh = (wattage / 1000) * daily hours * 30 days
  this.monthlyKwh = (this.wattage / 1000) * this.dailyUsageHours * 30;
  next();
});

// Index for efficient queries
deviceSchema.index({ user: 1, category: 1 });
deviceSchema.index({ user: 1, kanbanStatus: 1 });

module.exports = mongoose.model('Device', deviceSchema);
