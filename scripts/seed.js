// scripts/seed.js
// Seed the database with demo data for development/testing

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const mongoose = require('mongoose');
const User = require('../model/User');
const Device = require('../model/Device');
const EnergyEntry = require('../model/EnergyEntry');
const KanbanTask = require('../model/KanbanTask');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/energy-saver';

const seed = async () => {
  console.log('🌱 Starting database seed...');

  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB');

  // Clear existing data
  await Promise.all([
    User.deleteMany({}),
    Device.deleteMany({}),
    EnergyEntry.deleteMany({}),
    KanbanTask.deleteMany({}),
  ]);
  console.log('🗑️  Cleared existing data');

  // ─── Create Demo User ──────────────────────────────────────────────────────

  const user = await User.create({
    name: 'Alex Johnson',
    email: 'demo@energysaver.app',
    password: 'demo1234',
    settings: {
      energyUnit: 'kWh',
      currency: 'USD',
      electricityRate: 0.13,
      notifications: { emailAlerts: true, usageAlerts: true, weeklyReport: true, alertThreshold: 80 },
      dashboard: { defaultView: 'weekly', showCostEstimate: true, showCarbonFootprint: true, chartType: 'bar' },
      theme: 'light',
    },
  });
  console.log(`👤 Created demo user: ${user.email} / password: demo1234`);

  // ─── Create Devices ────────────────────────────────────────────────────────

  const deviceData = [
    { name: 'Central HVAC System', category: 'HVAC', wattage: 3500, dailyUsageHours: 8, location: 'Utility Room', status: 'on', icon: '❄️', kanbanStatus: 'in-progress', kanbanPriority: 'high', kanbanNotes: 'Schedule annual maintenance', isSmart: true },
    { name: 'LED Living Room Lights', category: 'Lighting', wattage: 60, dailyUsageHours: 5, location: 'Living Room', status: 'on', icon: '💡', kanbanStatus: 'done', kanbanPriority: 'low', isSmart: false },
    { name: 'Kitchen Refrigerator', category: 'Appliances', wattage: 150, dailyUsageHours: 24, location: 'Kitchen', status: 'on', icon: '🍳', kanbanStatus: 'todo', kanbanPriority: 'medium', isSmart: false },
    { name: '65" Smart TV', category: 'Electronics', wattage: 200, dailyUsageHours: 4, location: 'Living Room', status: 'standby', icon: '📺', kanbanStatus: 'backlog', kanbanPriority: 'low', kanbanNotes: 'Consider enabling eco mode', isSmart: true },
    { name: 'EV Car Charger', category: 'EV Charging', wattage: 7200, dailyUsageHours: 3, location: 'Garage', status: 'off', icon: '🔋', kanbanStatus: 'todo', kanbanPriority: 'medium', isSmart: true },
    { name: 'Water Heater', category: 'Water Heating', wattage: 4500, dailyUsageHours: 2, location: 'Basement', status: 'on', icon: '🚿', kanbanStatus: 'in-progress', kanbanPriority: 'high', kanbanNotes: 'Replace with heat pump water heater', isSmart: false },
    { name: 'Electric Oven', category: 'Cooking', wattage: 2400, dailyUsageHours: 1, location: 'Kitchen', status: 'off', icon: '🔥', kanbanStatus: 'backlog', kanbanPriority: 'low', isSmart: false },
    { name: 'Home Office Setup', category: 'Electronics', wattage: 350, dailyUsageHours: 9, location: 'Home Office', status: 'on', icon: '💻', kanbanStatus: 'done', kanbanPriority: 'medium', isSmart: false },
  ];

  const devices = await Device.insertMany(
    deviceData.map(d => ({ ...d, user: user._id }))
  );
  console.log(`🔌 Created ${devices.length} devices`);

  // ─── Create Energy Entries (last 90 days) ─────────────────────────────────

  const entries = [];
  const now = new Date();
  const rate = 0.13;
  const categories = ['HVAC', 'Lighting', 'Appliances', 'Electronics', 'Total'];

  for (let i = 90; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);

    // Daily total entry
    const baseKwh = 20 + Math.random() * 15;
    const seasonal = Math.sin((i / 90) * Math.PI) * 5; // Seasonal variation
    const kwh = parseFloat((baseKwh + seasonal).toFixed(2));

    entries.push({
      user: user._id,
      date,
      kwh,
      cost: parseFloat((kwh * rate).toFixed(4)),
      category: 'Total',
      source: 'manual',
    });

    // Category breakdown (every 3 days)
    if (i % 3 === 0) {
      const catData = [
        { category: 'HVAC', kwh: parseFloat((kwh * 0.45).toFixed(2)) },
        { category: 'Appliances', kwh: parseFloat((kwh * 0.2).toFixed(2)) },
        { category: 'Electronics', kwh: parseFloat((kwh * 0.15).toFixed(2)) },
        { category: 'Lighting', kwh: parseFloat((kwh * 0.1).toFixed(2)) },
      ];

      catData.forEach(c => {
        entries.push({
          user: user._id,
          date,
          kwh: c.kwh,
          cost: parseFloat((c.kwh * rate).toFixed(4)),
          category: c.category,
          source: 'estimate',
        });
      });
    }
  }

  await EnergyEntry.insertMany(entries);
  console.log(`📊 Created ${entries.length} energy entries`);

  // ─── Create Kanban Tasks ──────────────────────────────────────────────────

  const taskData = [
    {
      title: 'Annual HVAC Maintenance',
      description: 'Schedule professional inspection and tune-up of the central HVAC system to improve efficiency.',
      status: 'in-progress',
      priority: 'high',
      category: 'Maintenance',
      device: devices[0]._id,
      estimatedSavings: 45,
      dueDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'Install Smart Thermostat',
      description: 'Replace old thermostat with Nest Learning Thermostat for automated temperature control.',
      status: 'todo',
      priority: 'high',
      category: 'Installation',
      estimatedSavings: 80,
      dueDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'LED Bulb Replacement Complete',
      description: 'Replaced all 24 incandescent bulbs with LED equivalents throughout the house.',
      status: 'done',
      priority: 'medium',
      category: 'Upgrade',
      device: devices[1]._id,
      estimatedSavings: 30,
      actualSavings: 28,
    },
    {
      title: 'Energy Audit Assessment',
      description: 'Book a professional home energy audit to identify insulation gaps and efficiency opportunities.',
      status: 'backlog',
      priority: 'medium',
      category: 'Audit',
      estimatedSavings: 100,
    },
    {
      title: 'Water Heater Inspection',
      description: 'Check water heater efficiency and consider upgrading to heat pump water heater.',
      status: 'in-progress',
      priority: 'high',
      category: 'Inspection',
      device: devices[5]._id,
      estimatedSavings: 60,
      dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'Solar Panel Feasibility Study',
      description: 'Get quotes from 3 solar installers and assess roof suitability for panel installation.',
      status: 'backlog',
      priority: 'high',
      category: 'Upgrade',
      estimatedSavings: 350,
    },
    {
      title: 'Enable EV Charger Smart Scheduling',
      description: 'Configure EV charger to charge during off-peak hours (10pm-6am) to reduce electricity costs.',
      status: 'todo',
      priority: 'medium',
      category: 'Optimization',
      device: devices[4]._id,
      estimatedSavings: 25,
    },
    {
      title: 'Seal Air Leaks',
      description: 'Inspect and caulk window frames, door seals, and attic access to prevent heat loss.',
      status: 'done',
      priority: 'low',
      category: 'Maintenance',
      estimatedSavings: 20,
      actualSavings: 18,
    },
  ];

  await KanbanTask.insertMany(taskData.map(t => ({ ...t, user: user._id })));
  console.log(`📋 Created ${taskData.length} kanban tasks`);

  console.log('\n✅ Database seeded successfully!');
  console.log('\n🔑 Login credentials:');
  console.log('   Email:    demo@energysaver.app');
  console.log('   Password: demo1234\n');

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch(err => {
  console.error('❌ Seed error:', err);
  process.exit(1);
});
