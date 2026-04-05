// model/User.js
// User schema and model for authentication and settings

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [50, 'Name cannot exceed 50 characters'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false, // Never return password in queries by default
  },
  avatar: {
    type: String,
    default: null,
  },
  settings: {
    energyUnit: {
      type: String,
      enum: ['kWh', 'MWh', 'BTU'],
      default: 'kWh',
    },
    currency: {
      type: String,
      enum: ['USD', 'EUR', 'GBP', 'EGP'],
      default: 'USD',
    },
    electricityRate: {
      type: Number,
      default: 0.12, // per kWh
    },
    notifications: {
      emailAlerts: { type: Boolean, default: true },
      usageAlerts: { type: Boolean, default: true },
      weeklyReport: { type: Boolean, default: false },
      alertThreshold: { type: Number, default: 100 }, // kWh
    },
    dashboard: {
      defaultView: {
        type: String,
        enum: ['daily', 'weekly', 'monthly'],
        default: 'weekly',
      },
      showCostEstimate: { type: Boolean, default: true },
      showCarbonFootprint: { type: Boolean, default: true },
      chartType: {
        type: String,
        enum: ['bar', 'line', 'area'],
        default: 'bar',
      },
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'light',
    },
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  lastLogin: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Method to compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Virtual for initials (avatar fallback)
userSchema.virtual('initials').get(function () {
  return this.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
});

userSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('User', userSchema);
