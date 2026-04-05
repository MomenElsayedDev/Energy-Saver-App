// model/EnergyEntry.js
// Energy consumption log entries for analytics and reporting

const mongoose = require('mongoose');

const energyEntrySchema = new mongoose.Schema({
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
  date: {
    type: Date,
    required: [true, 'Date is required'],
    index: true,
  },
  kwh: {
    type: Number,
    required: [true, 'Energy consumption (kWh) is required'],
    min: [0, 'Energy consumption cannot be negative'],
  },
  cost: {
    type: Number,
    default: 0,
    min: 0,
  },
  source: {
    type: String,
    enum: ['manual', 'smart-meter', 'api', 'estimate'],
    default: 'manual',
  },
  category: {
    type: String,
    enum: [
      'HVAC', 'Lighting', 'Appliances', 'Electronics',
      'EV Charging', 'Water Heating', 'Cooking', 'Other', 'Total'
    ],
    default: 'Total',
  },
  // Peak vs off-peak tracking
  peakHours: {
    type: Number,
    default: 0,
    min: 0,
  },
  offPeakHours: {
    type: Number,
    default: 0,
    min: 0,
  },
  // Carbon footprint (kg CO2)
  carbonKg: {
    type: Number,
    default: 0,
  },
  notes: {
    type: String,
    default: '',
    maxlength: 500,
  },
  // Weather context (affects energy usage)
  weather: {
    temperature: { type: Number, default: null },
    condition: { type: String, default: null },
  },
  // Billing period marker
  isBillingPeriodEnd: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Calculate carbon footprint and cost before save
energyEntrySchema.pre('save', function (next) {
  // Average carbon intensity: 0.386 kg CO2 per kWh (US grid average)
  this.carbonKg = parseFloat((this.kwh * 0.386).toFixed(3));
  next();
});

// Compound index for date-range queries
energyEntrySchema.index({ user: 1, date: -1 });
energyEntrySchema.index({ user: 1, category: 1, date: -1 });

// Static method to get daily aggregates
energyEntrySchema.statics.getDailyAggregates = function (userId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          day: { $dayOfMonth: '$date' },
        },
        totalKwh: { $sum: '$kwh' },
        totalCost: { $sum: '$cost' },
        totalCarbon: { $sum: '$carbonKg' },
        entryCount: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
  ]);
};

// Static method to get monthly aggregates
energyEntrySchema.statics.getMonthlyAggregates = function (userId, year) {
  return this.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        date: {
          $gte: new Date(`${year}-01-01`),
          $lte: new Date(`${year}-12-31`),
        },
      },
    },
    {
      $group: {
        _id: { month: { $month: '$date' } },
        totalKwh: { $sum: '$kwh' },
        totalCost: { $sum: '$cost' },
        totalCarbon: { $sum: '$carbonKg' },
      },
    },
    { $sort: { '_id.month': 1 } },
  ]);
};

module.exports = mongoose.model('EnergyEntry', energyEntrySchema);
