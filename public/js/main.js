// public/js/main.js — Core frontend: theme, nav, toasts, API helper
'use strict';

// ─── Theme ───────────────────────────────────────────────────────────────────
const ThemeManager = {
  init() {
    const saved = localStorage.getItem('energySaverTheme') || 'light';
    this.apply(saved, false);
  },
  apply(theme, save) {
    if (save !== false) localStorage.setItem('energySaverTheme', theme);
    const resolved = theme === 'auto'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : theme;
    document.documentElement.setAttribute('data-theme', resolved);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      btn.textContent = resolved === 'dark' ? '\u2600\uFE0F' : '\uD83C\uDF19';
      btn.title = resolved === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }
    document.querySelectorAll('input[name="theme"]').forEach(r => { r.checked = r.value === theme; });
  },
  toggle() {
    const cur = localStorage.getItem('energySaverTheme') || 'light';
    this.apply(cur === 'dark' ? 'light' : 'dark');
  }
};
function toggleTheme() { ThemeManager.toggle(); }
window.toggleTheme = toggleTheme;

// ─── Nav active link ─────────────────────────────────────────────────────────
function initNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href') !== '/' && path.startsWith(a.getAttribute('href'))) {
      a.classList.add('active');
    }
  });
}

// ─── Toasts ──────────────────────────────────────────────────────────────────
const Toast = {
  _c: null,
  _box() {
    if (!this._c) {
      this._c = document.createElement('div');
      this._c.style.cssText = 'position:fixed;bottom:1.5rem;right:1.5rem;z-index:9999;display:flex;flex-direction:column;gap:.5rem;pointer-events:none';
      document.body.appendChild(this._c);
    }
    return this._c;
  },
  show(msg, type, ms) {
    ms = ms || 3500;
    const P = {
      success:'background:#dcfce7;color:#166534;border-color:#bbf7d0',
      error:  'background:#fee2e2;color:#991b1b;border-color:#fecaca',
      warning:'background:#fef9c3;color:#854d0e;border-color:#fef08a',
      info:   'background:#e0f2fe;color:#0369a1;border-color:#bae6fd'
    };
    const I = {success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};
    const el = document.createElement('div');
    el.style.cssText = (P[type]||P.info)+';border:1px solid;border-radius:10px;padding:.75rem 1.1rem;display:flex;align-items:center;gap:.6rem;font-size:.875rem;box-shadow:0 4px 16px rgba(0,0,0,.12);pointer-events:all;cursor:pointer;max-width:320px;animation:_tin .3s ease';
    el.innerHTML = '<span>'+(I[type]||'')+'</span><span>'+msg+'</span>';
    el.onclick = () => this._rm(el);
    this._box().appendChild(el);
    setTimeout(() => this._rm(el), ms);
  },
  _rm(el) { el.style.animation='_tout .3s ease forwards'; setTimeout(()=>el.remove(),300); },
  success(m){this.show(m,'success');},
  error(m){this.show(m,'error');},
  warning(m){this.show(m,'warning');},
  info(m){this.show(m,'info');}
};
window.Toast = Toast;

// ─── API ─────────────────────────────────────────────────────────────────────
const API = {
  async request(url, opts) {
    opts = opts || {};
    const res  = await fetch(url, { headers: {'Content-Type':'application/json',...(opts.headers||{})}, ...opts });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'HTTP '+res.status);
    return data;
  },
  get:    function(u)    { return API.request(u); },
  post:   function(u,b)  { return API.request(u,{method:'POST',  body:JSON.stringify(b)}); },
  patch:  function(u,b)  { return API.request(u,{method:'PATCH', body:JSON.stringify(b)}); },
  delete: function(u)    { return API.request(u,{method:'DELETE'}); }
};
window.API = API;

// ─── CSV Export ──────────────────────────────────────────────────────────────
async function exportData() {
  try {
    Toast.info('Preparing export…');
    const data = await API.get('/api/energy?limit=1000');
    const rows = data.data || [];
    if (!rows.length) { Toast.warning('No data to export'); return; }
    const hdr = ['Date','kWh','Cost ($)','Category','Carbon (kg)','Source','Notes'];
    const csv = [hdr, ...rows.map(e => [
      new Date(e.date).toLocaleDateString(), e.kwh, e.cost.toFixed(4),
      e.category, (e.carbonKg||0).toFixed(3), e.source,
      '"'+(e.notes||'').replace(/"/g,'""')+'"'
    ])].map(r=>r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
    a.download = 'energy-'+new Date().toISOString().split('T')[0]+'.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    Toast.success('Exported '+rows.length+' entries');
  } catch(e) { Toast.error('Export failed: '+e.message); }
}
window.exportData = exportData;

// ─── Counter animation ───────────────────────────────────────────────────────
function animateCounter(el, from, to, dur, dec) {
  dur = dur||700; dec = dec||0;
  const s = performance.now(), d = to - from;
  (function step(now) {
    const p = Math.min((now-s)/dur,1);
    el.textContent = (from + d*(1-Math.pow(1-p,3))).toFixed(dec);
    if (p<1) requestAnimationFrame(step);
  })(performance.now());
}
window.animateCounter = animateCounter;

// ─── Auto dismiss alerts ─────────────────────────────────────────────────────
function autoDismiss() {
  document.querySelectorAll('.alert-success').forEach(el => {
    setTimeout(() => {
      el.style.transition = 'opacity .4s,margin .4s,padding .4s';
      el.style.opacity = '0'; el.style.marginBottom = '0'; el.style.padding = '0';
      setTimeout(() => el.remove(), 400);
    }, 4000);
  });
}

// ─── Keyframes ───────────────────────────────────────────────────────────────
const _s = document.createElement('style');
_s.textContent = '@keyframes _tin{from{transform:translateX(110%);opacity:0}to{transform:none;opacity:1}}@keyframes _tout{to{transform:translateX(110%);opacity:0}}';
document.head.appendChild(_s);

// ─── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  ThemeManager.init();
  initNav();
  autoDismiss();
  // Settings page: wire theme radio buttons for live preview
  document.querySelectorAll('input[name="theme"]').forEach(function(r) {
    r.addEventListener('change', function() { ThemeManager.apply(r.value); });
  });
});
