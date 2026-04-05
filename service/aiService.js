// service/aiService.js
// AI-powered energy saving recommendations via Anthropic API

const fetch = require('node-fetch');

/**
 * Generate AI-powered energy saving recommendations
 * @param {Object} data - User's energy data and device list
 * @returns {Object} AI recommendations
 */
const getEnergyRecommendations = async (data) => {
  const { devices, energySummary, settings } = data;

  // Build context from user's data
  const deviceList = devices.map(d =>
    `- ${d.name} (${d.category}): ${d.wattage}W, ${d.dailyUsageHours}h/day ≈ ${d.monthlyKwh?.toFixed(1)} kWh/month`
  ).join('\n');

  const prompt = `You are an expert energy efficiency advisor. Analyze this home's energy usage and provide actionable recommendations.

USER'S ENERGY DATA:
- Average monthly consumption: ${energySummary.monthlyAvg?.toFixed(1) || 'N/A'} kWh
- This month's usage: ${energySummary.currentMonth?.toFixed(1) || 'N/A'} kWh  
- Monthly electricity cost: $${energySummary.monthlyCost?.toFixed(2) || 'N/A'}
- Electricity rate: $${settings?.electricityRate || 0.12}/kWh
- Carbon footprint: ${energySummary.carbonKg?.toFixed(1) || 'N/A'} kg CO2/month

REGISTERED DEVICES:
${deviceList || 'No devices registered yet'}

Please provide:
1. TOP 3 immediate energy-saving actions (with estimated monthly savings in kWh and dollars)
2. 2 longer-term efficiency upgrades to consider
3. One insight about their usage patterns

Format as JSON with this structure:
{
  "immediateActions": [
    {"title": "...", "description": "...", "estimatedSavingsKwh": 0, "estimatedSavingsDollars": 0, "difficulty": "easy|medium|hard"}
  ],
  "longTermUpgrades": [
    {"title": "...", "description": "...", "estimatedSavingsKwh": 0, "estimatedSavingsDollars": 0, "investmentRange": "..."}
  ],
  "usageInsight": "...",
  "overallScore": 0-100,
  "scoreLabel": "Poor|Fair|Good|Excellent"
}`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const result = await response.json();
    const content = result.content[0]?.text || '';

    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Invalid AI response format');

    return {
      success: true,
      recommendations: JSON.parse(jsonMatch[0]),
      generatedAt: new Date(),
    };

  } catch (error) {
    console.error('AI Service error:', error.message);

    // Return fallback recommendations if API fails
    return {
      success: false,
      error: error.message,
      recommendations: getFallbackRecommendations(data),
      generatedAt: new Date(),
      isFallback: true,
    };
  }
};

/**
 * Fallback recommendations when AI API is unavailable
 */
const getFallbackRecommendations = (data) => {
  const { energySummary, settings } = data;
  const rate = settings?.electricityRate || 0.12;

  return {
    immediateActions: [
      {
        title: 'Switch to LED Lighting',
        description: 'Replace all incandescent bulbs with LED alternatives. LEDs use 75% less energy and last 25x longer.',
        estimatedSavingsKwh: 30,
        estimatedSavingsDollars: parseFloat((30 * rate).toFixed(2)),
        difficulty: 'easy',
      },
      {
        title: 'Enable Smart Power Strips',
        description: 'Use smart power strips to eliminate phantom loads from electronics in standby mode.',
        estimatedSavingsKwh: 15,
        estimatedSavingsDollars: parseFloat((15 * rate).toFixed(2)),
        difficulty: 'easy',
      },
      {
        title: 'Optimize HVAC Schedule',
        description: 'Set your thermostat 7-10°F lower when away or asleep to save up to 10% annually on heating/cooling.',
        estimatedSavingsKwh: 50,
        estimatedSavingsDollars: parseFloat((50 * rate).toFixed(2)),
        difficulty: 'medium',
      },
    ],
    longTermUpgrades: [
      {
        title: 'Smart Thermostat Installation',
        description: 'Install a programmable smart thermostat for automated, optimized climate control.',
        estimatedSavingsKwh: 100,
        estimatedSavingsDollars: parseFloat((100 * rate).toFixed(2)),
        investmentRange: '$100-250',
      },
      {
        title: 'Solar Panel Assessment',
        description: 'Get a solar feasibility assessment. Solar can eliminate 50-90% of electricity bills.',
        estimatedSavingsKwh: 300,
        estimatedSavingsDollars: parseFloat((300 * rate).toFixed(2)),
        investmentRange: '$8,000-20,000',
      },
    ],
    usageInsight: 'Your energy consumption data suggests there are several opportunities to reduce usage during peak hours. Consider shifting high-energy tasks like laundry and dishwashing to off-peak hours (10 PM - 6 AM).',
    overallScore: 65,
    scoreLabel: 'Good',
  };
};

/**
 * Analyze energy trends and anomalies
 */
const analyzeEnergyTrend = async (entries) => {
  if (!entries || entries.length < 7) {
    return { trend: 'insufficient-data', message: 'Not enough data for trend analysis' };
  }

  const recent = entries.slice(-7).reduce((sum, e) => sum + e.kwh, 0) / 7;
  const previous = entries.slice(-14, -7).reduce((sum, e) => sum + e.kwh, 0) / 7;

  const changePercent = previous > 0 ? ((recent - previous) / previous) * 100 : 0;

  return {
    trend: changePercent > 5 ? 'increasing' : changePercent < -5 ? 'decreasing' : 'stable',
    changePercent: parseFloat(changePercent.toFixed(1)),
    recentAvgKwh: parseFloat(recent.toFixed(2)),
    previousAvgKwh: parseFloat(previous.toFixed(2)),
  };
};

module.exports = { getEnergyRecommendations, analyzeEnergyTrend };
