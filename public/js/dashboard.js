// public/js/dashboard.js
// Dashboard charts, analytics, and AI recommendations

'use strict';

// Chart.js default style
Chart.defaults.font.family = "'DM Sans', sans-serif";
Chart.defaults.color = '#64748b';

// ─── Chart Colors ─────────────────────────────────────────────────────────────

const CHART_COLORS = {
  primary: '#0ea5e9',
  accent: '#22d3ee',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  purple: '#a855f7',
  pink: '#ec4899',
  orange: '#f97316',
};

const CATEGORY_COLORS = [
  '#0ea5e9', '#22d3ee', '#22c55e', '#f59e0b',
  '#ef4444', '#a855f7', '#ec4899', '#f97316',
];

// ─── Consumption Chart ────────────────────────────────────────────────────────

let consumptionChart = null;

async function loadConsumptionChart(period = 'weekly') {
  try {
    const data = await API.get(`/api/dashboard/chart?period=${period}`);
    const { labels, kwhData, costData } = data.data;

    const ctx = document.getElementById('consumptionChart');
    if (!ctx) return;

    if (consumptionChart) consumptionChart.destroy();

    consumptionChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'kWh Used',
            data: kwhData,
            backgroundColor: 'rgba(14,165,233,0.15)',
            borderColor: '#0ea5e9',
            borderWidth: 2,
            borderRadius: 6,
            borderSkipped: false,
          },
          {
            label: 'Cost ($)',
            data: costData,
            backgroundColor: 'rgba(34,211,238,0.1)',
            borderColor: '#22d3ee',
            borderWidth: 2,
            borderRadius: 6,
            borderSkipped: false,
            yAxisID: 'y2',
          }
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end' },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#f1f5f9',
            bodyColor: '#94a3b8',
            borderColor: '#334155',
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label(ctx) {
                const prefix = ctx.datasetIndex === 0 ? '' : '$';
                const suffix = ctx.datasetIndex === 0 ? ' kWh' : '';
                return ` ${ctx.dataset.label}: ${prefix}${ctx.parsed.y.toFixed(2)}${suffix}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { callback: (v) => `${v} kWh` },
          },
          y2: {
            beginAtZero: true,
            position: 'right',
            grid: { display: false },
            ticks: { callback: (v) => `$${v.toFixed(0)}` },
          },
        },
      },
    });
  } catch (err) {
    console.error('Chart load error:', err);
  }
}

// ─── Category Chart ───────────────────────────────────────────────────────────

let categoryChart = null;

async function loadCategories() {
  try {
    const data = await API.get('/api/dashboard/categories');
    const categories = data.data;

    const ctx = document.getElementById('categoryChart');
    if (!ctx) return;

    if (categoryChart) categoryChart.destroy();

    if (categories.length === 0) {
      document.getElementById('categoryLegend').innerHTML =
        '<p style="text-align:center;color:var(--text-muted);padding:1rem">No category data yet</p>';
      return;
    }

    const labels = categories.map(c => c.category);
    const values = categories.map(c => c.kwh);
    const total = values.reduce((a, b) => a + b, 0);

    categoryChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: CATEGORY_COLORS.slice(0, labels.length),
          borderWidth: 2,
          borderColor: getComputedStyle(document.documentElement)
            .getPropertyValue('--bg-card').trim() || '#fff',
          hoverOffset: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${ctx.parsed.toFixed(1)} kWh (${((ctx.parsed / total) * 100).toFixed(1)}%)`
            }
          }
        }
      },
    });

    // Render custom legend
    const legend = document.getElementById('categoryLegend');
    if (legend) {
      legend.innerHTML = categories.map((c, i) => {
        const pct = total > 0 ? ((c.kwh / total) * 100).toFixed(1) : 0;
        return `
          <div class="legend-item">
            <div class="legend-label">
              <span class="legend-dot" style="background:${CATEGORY_COLORS[i]}"></span>
              ${c.category}
            </div>
            <div class="legend-bar">
              <div class="legend-fill" style="width:${pct}%;background:${CATEGORY_COLORS[i]}"></div>
            </div>
            <span class="legend-value">${c.kwh.toFixed(1)} kWh</span>
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    console.error('Category chart error:', err);
  }
}

// ─── AI Recommendations ───────────────────────────────────────────────────────

async function loadRecommendations() {
  const container = document.getElementById('recommendations-container');
  const btn = document.getElementById('aiBtn');
  if (!container) return;

  container.innerHTML = `
    <div class="ai-loading">
      <div class="spinner"></div>
      <p>Analyzing your energy usage...</p>
    </div>
  `;
  btn.disabled = true;
  btn.textContent = 'Loading...';

  try {
    const data = await API.post('/api/dashboard/recommendations', {});
    const rec = data.data.recommendations;
    const isFallback = data.data.isFallback;

    container.innerHTML = `
      <div class="ai-score">
        <div class="score-value">${rec.overallScore}</div>
        <div class="score-info">
          <div class="score-label">Energy Score: ${rec.scoreLabel}</div>
          <div class="score-insight">${rec.usageInsight}</div>
        </div>
      </div>
      ${isFallback ? '<div class="alert alert-warning" style="font-size:0.8rem;margin-bottom:0.75rem">⚠️ Using default recommendations (AI API unavailable)</div>' : ''}
      <div class="recommendations-list">
        <strong style="font-size:0.8rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em">Immediate Actions</strong>
        ${(rec.immediateActions || []).map(a => `
          <div class="rec-item">
            <div class="rec-header">
              <span class="rec-title">${a.title}</span>
              <span class="badge badge-${a.difficulty === 'easy' ? 'low' : a.difficulty === 'medium' ? 'medium' : 'high'} rec-badge">
                ${a.difficulty}
              </span>
            </div>
            <p class="rec-desc">${a.description}</p>
            <div class="rec-savings">
              💡 Save ~${a.estimatedSavingsKwh} kWh/mo ($${(a.estimatedSavingsDollars || 0).toFixed(2)}/mo)
            </div>
          </div>
        `).join('')}
        
        ${rec.longTermUpgrades?.length ? `
          <strong style="font-size:0.8rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;display:block;margin-top:0.75rem">Long-Term Upgrades</strong>
          ${rec.longTermUpgrades.map(u => `
            <div class="rec-item">
              <div class="rec-header">
                <span class="rec-title">${u.title}</span>
                <span class="badge rec-badge">${u.investmentRange || ''}</span>
              </div>
              <p class="rec-desc">${u.description}</p>
              <div class="rec-savings">
                💡 Potential: ~${u.estimatedSavingsKwh} kWh/mo
              </div>
            </div>
          `).join('')}
        ` : ''}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `
      <div class="alert alert-error">
        Failed to load recommendations: ${err.message}
      </div>
    `;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Refresh';
  }
}

// ─── Period Tab Switching ─────────────────────────────────────────────────────

function initPeriodTabs() {
  const tabs = document.querySelectorAll('.period-btn');
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      loadConsumptionChart(btn.dataset.period);
    });
  });
}

// ─── Stat Card Animations ─────────────────────────────────────────────────────

function animateStatCards() {
  document.querySelectorAll('.stat-value').forEach(el => {
    const text = el.textContent;
    const num = parseFloat(text.replace(/[^0-9.]/g, ''));
    const decimals = text.includes('.') ? (text.split('.')[1]?.replace(/[^0-9]/g, '').length || 0) : 0;

    if (!isNaN(num) && num > 0) {
      const suffix = text.replace(/[0-9.,]/g, '').trim();
      animateCounter(el, 0, num, 800, decimals);
      // Restore suffix after animation
      setTimeout(() => { el.innerHTML = `${num.toFixed(decimals)} <small>${suffix}</small>` || text; }, 820);
    }
  });
}

// ─── Init ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Load charts
  const defaultPeriod = 'weekly';
  loadConsumptionChart(defaultPeriod);
  loadCategories();
  initPeriodTabs();

  // Animate stat cards after a brief delay
  setTimeout(animateStatCards, 200);
});
