// service/energyService.js
'use strict';

const mongoose    = require('mongoose');
const EnergyEntry = require('../model/EnergyEntry');
const Device      = require('../model/Device');

// Helper: safe ObjectId conversion
const toObjId = (id) => {
  try { return new mongoose.Types.ObjectId(id.toString()); }
  catch(e) { return null; }
};

// ─── Dashboard stats ──────────────────────────────────────────────────────────
const getDashboardStats = async (userId) => {
  const oid = toObjId(userId);
  if (!oid) return { currentMonth:{kwh:0,cost:0,carbon:0}, lastMonth:{kwh:0,cost:0}, changePercent:0, weeklyData:[], deviceCount:0 };

  const now             = new Date();
  const startOfMonth    = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth= new Date(now.getFullYear(), now.getMonth()-1, 1);
  const endOfLastMonth  = new Date(now.getFullYear(), now.getMonth(), 0);
  const startOf7Days    = new Date(now.getTime() - 7*24*60*60*1000);

  const [curData, prevData, last7, deviceCount] = await Promise.all([
    EnergyEntry.aggregate([
      { $match: { user: oid, date: { $gte: startOfMonth } } },
      { $group: { _id: null, totalKwh:{$sum:'$kwh'}, totalCost:{$sum:'$cost'}, totalCarbon:{$sum:'$carbonKg'} } },
    ]),
    EnergyEntry.aggregate([
      { $match: { user: oid, date: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
      { $group: { _id: null, totalKwh:{$sum:'$kwh'}, totalCost:{$sum:'$cost'} } },
    ]),
    EnergyEntry.find({ user: userId, date: { $gte: startOf7Days } }).sort({ date:1 }).lean(),
    Device.countDocuments({ user: userId, isActive: true }),
  ]);

  const cur  = curData[0]  || { totalKwh:0, totalCost:0, totalCarbon:0 };
  const prev = prevData[0] || { totalKwh:0, totalCost:0 };
  const chg  = prev.totalKwh > 0
    ? parseFloat(((cur.totalKwh - prev.totalKwh) / prev.totalKwh * 100).toFixed(1))
    : 0;

  return {
    currentMonth: { kwh: parseFloat(cur.totalKwh.toFixed(2)), cost: parseFloat(cur.totalCost.toFixed(2)), carbon: parseFloat(cur.totalCarbon.toFixed(2)) },
    lastMonth:    { kwh: parseFloat(prev.totalKwh.toFixed(2)), cost: parseFloat(prev.totalCost.toFixed(2)) },
    changePercent: chg,
    weeklyData: last7,
    deviceCount,
  };
};

// ─── Chart data ───────────────────────────────────────────────────────────────
const getChartData = async (userId, period) => {
  const oid = toObjId(userId);
  if (!oid) return { labels:[], kwhData:[], costData:[], carbonData:[] };

  const now = new Date();
  let startDate;
  if (period === 'monthly') {
    startDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  } else if (period === 'daily') {
    startDate = new Date(now.getTime() - 24*60*60*1000);
  } else {
    startDate = new Date(now.getTime() - 7*24*60*60*1000);
  }

  const groupId = period === 'monthly'
    ? { year:{$year:'$date'}, month:{$month:'$date'} }
    : { year:{$year:'$date'}, month:{$month:'$date'}, day:{$dayOfMonth:'$date'} };

  const data = await EnergyEntry.aggregate([
    { $match: { user: oid, date: { $gte: startDate } } },
    { $group: { _id: groupId, kwh:{$sum:'$kwh'}, cost:{$sum:'$cost'}, carbon:{$sum:'$carbonKg'} } },
    { $sort: { '_id.year':1, '_id.month':1, '_id.day':1 } },
  ]);

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const labels=[], kwhData=[], costData=[], carbonData=[];

  data.forEach(item => {
    const label = period === 'monthly'
      ? `${MONTHS[item._id.month-1]} ${item._id.year}`
      : `${item._id.month}/${item._id.day}`;
    labels.push(label);
    kwhData.push(parseFloat(item.kwh.toFixed(2)));
    costData.push(parseFloat(item.cost.toFixed(2)));
    carbonData.push(parseFloat(item.carbon.toFixed(2)));
  });

  return { labels, kwhData, costData, carbonData };
};

// ─── Category breakdown ───────────────────────────────────────────────────────
const getCategoryBreakdown = async (userId) => {
  const oid = toObjId(userId);
  if (!oid) return [];

  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const data = await EnergyEntry.aggregate([
    { $match: { user: oid, date: { $gte: startOfMonth }, category: { $ne: 'Total' } } },
    { $group: { _id: '$category', totalKwh: { $sum: '$kwh' } } },
    { $sort: { totalKwh: -1 } },
  ]);
  return data.map(d => ({ category: d._id, kwh: parseFloat(d.totalKwh.toFixed(2)) }));
};

// ─── Cost calculation ─────────────────────────────────────────────────────────
const calculateCost = (kwh, rate) => parseFloat((kwh * (rate || 0.12)).toFixed(4));

module.exports = { getDashboardStats, getChartData, getCategoryBreakdown, calculateCost };
