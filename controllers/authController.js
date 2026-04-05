// controllers/authController.js
'use strict';

const User = require('../model/User');

// ─── Show Login ───────────────────────────────────────────────────────────────
const showLogin = (req, res) => {
  const errors   = req.session.formErrors || [];
  const formData = req.session.formData   || {};
  const message  = req.session.message   || null;
  delete req.session.formErrors;
  delete req.session.formData;
  delete req.session.message;
  res.send(authPage('login', { errors, formData, message }));
};

// ─── Login POST ───────────────────────────────────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email, isActive: true }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      req.session.formErrors = [{ msg: 'Invalid email or password' }];
      req.session.formData   = { email };
      return res.redirect('/auth/login');
    }
    req.session.userId   = user._id.toString();
    req.session.userName = user.name;
    await User.findByIdAndUpdate(user._id, { lastLogin: new Date() });
    const returnTo = req.session.returnTo || '/dashboard';
    delete req.session.returnTo;
    res.redirect(returnTo);
  } catch (err) {
    console.error('Login error:', err);
    req.session.formErrors = [{ msg: 'Login failed. Please try again.' }];
    res.redirect('/auth/login');
  }
};

// ─── Show Register ────────────────────────────────────────────────────────────
const showRegister = (req, res) => {
  const errors   = req.session.formErrors || [];
  const formData = req.session.formData   || {};
  delete req.session.formErrors;
  delete req.session.formData;
  res.send(authPage('register', { errors, formData, message: null }));
};

// ─── Register POST ────────────────────────────────────────────────────────────
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      req.session.formErrors = [{ msg: 'Email already registered. Please login.' }];
      req.session.formData   = { name, email };
      return res.redirect('/auth/register');
    }
    const user = await User.create({ name, email, password });
    req.session.userId   = user._id.toString();
    req.session.userName = user.name;
    req.session.message  = `Welcome to Energy Saver, ${user.name}!`;
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Register error:', err);
    req.session.formErrors = [{ msg: err.message || 'Registration failed.' }];
    req.session.formData   = req.body;
    res.redirect('/auth/register');
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
const logout = (req, res) => {
  req.session.destroy(err => {
    if (err) console.error('Logout error:', err);
    res.redirect('/auth/login');
  });
};

// ─── Profile GET ──────────────────────────────────────────────────────────────
const showProfile = async (req, res) => {
  try {
    const user       = await User.findById(req.session.userId).lean();
    if (!user) return res.redirect('/auth/login');
    const errors     = req.session.formErrors || [];
    const successMsg = req.session.successMessage || null;
    delete req.session.formErrors;
    delete req.session.successMessage;
    res.send(profilePage(user, { errors, successMsg }));
  } catch (err) {
    res.redirect('/dashboard');
  }
};

// ─── Profile POST ─────────────────────────────────────────────────────────────
const updateProfile = async (req, res) => {
  try {
    const { name, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.session.userId).select('+password');
    if (newPassword) {
      if (!currentPassword) {
        req.session.formErrors = [{ msg: 'Current password required to change password' }];
        return res.redirect('/auth/profile');
      }
      if (!(await user.comparePassword(currentPassword))) {
        req.session.formErrors = [{ msg: 'Current password is incorrect' }];
        return res.redirect('/auth/profile');
      }
      user.password = newPassword;
    }
    user.name = name;
    await user.save();
    req.session.userName = name;
    req.session.successMessage = 'Profile updated successfully!';
    res.redirect('/auth/profile');
  } catch (err) {
    req.session.formErrors = [{ msg: 'Failed to update profile.' }];
    res.redirect('/auth/profile');
  }
};

// ─── Navbar (shared) ──────────────────────────────────────────────────────────
const renderNavbar = (user) => {
  const initials = (user && user.name)
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';
  return `
<script>
  /* Instant theme — runs before first paint to prevent flash */
  (function(){
    var t=localStorage.getItem('energySaverTheme')||'light';
    document.documentElement.setAttribute('data-theme',
      t==='auto'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t);
  })();
<\/script>
<nav class="navbar">
  <div class="nav-brand"><a href="/dashboard">&#9889; Energy Saver</a></div>
  <div class="nav-links">
    <a href="/dashboard">Dashboard</a>
    <a href="/devices">Devices</a>
    <a href="/energy">Energy Log</a>
    <a href="/kanban">Kanban</a>
    <a href="/settings">Settings</a>
  </div>
  <div class="nav-user">
    <button class="theme-toggle-btn" id="themeToggleBtn"
      onclick="toggleTheme()" aria-label="Toggle theme">&#127769;</button>
    <span class="avatar-sm">${initials}</span>
    <a href="/auth/logout" class="btn btn-sm btn-outline">Logout</a>
  </div>
</nav>`;
};

// ─── Auth page HTML ───────────────────────────────────────────────────────────
const authPage = (type, { errors, formData, message }) => {
  const isLogin = type === 'login';
  const title   = isLogin ? 'Sign In' : 'Create Account';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="/css/auth.css">
  <script>
    (function(){
      var t=localStorage.getItem('energySaverTheme')||'light';
      document.documentElement.setAttribute('data-theme',
        t==='auto'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t);
    })();
  <\/script>
</head>
<body class="auth-body">
  <div class="auth-container">
    <div class="auth-brand">
      <div class="auth-logo">&#9889;</div>
      <h1>Energy Saver</h1>
      <p>Smart energy monitoring &amp; management</p>
    </div>
    <div class="auth-card">
      <h2>${title}</h2>
      ${message ? `<div class="alert alert-success">${message}</div>` : ''}
      ${errors.length ? `<div class="alert alert-error">${errors.map(e=>e.msg).join('<br>')}</div>` : ''}
      <form action="/auth/${isLogin ? 'login' : 'register'}" method="POST" class="auth-form">
        ${!isLogin ? `
        <div class="form-group">
          <label for="name">Full Name</label>
          <input type="text" id="name" name="name" placeholder="John Smith"
            value="${formData.name||''}" required autocomplete="name">
        </div>` : ''}
        <div class="form-group">
          <label for="email">Email Address</label>
          <input type="email" id="email" name="email" placeholder="you@example.com"
            value="${formData.email||''}" required autocomplete="email">
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <div class="input-with-toggle">
            <input type="password" id="password" name="password" placeholder="&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;"
              required autocomplete="${isLogin?'current-password':'new-password'}">
            <button type="button" class="toggle-password" onclick="
              var i=document.getElementById('password');
              i.type=i.type==='password'?'text':'password';">&#128065;</button>
          </div>
        </div>
        ${!isLogin ? `
        <div class="form-group">
          <label for="confirmPassword">Confirm Password</label>
          <input type="password" id="confirmPassword" name="confirmPassword"
            placeholder="&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;" required autocomplete="new-password">
        </div>` : ''}
        <button type="submit" class="btn btn-primary btn-full">${title}</button>
      </form>
      <div class="auth-footer">
        ${isLogin
          ? '<p>Don\'t have an account? <a href="/auth/register">Create one free</a></p>'
          : '<p>Already have an account? <a href="/auth/login">Sign in</a></p>'}
      </div>
    </div>
  </div>
</body>
</html>`;
};

// ─── Profile page HTML ────────────────────────────────────────────────────────
const profilePage = (user, { errors, successMsg }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Profile — Energy Saver</title>
  <link rel="stylesheet" href="/css/main.css">
</head>
<body>
  ${renderNavbar(user)}
  <div class="page-container">
    <div class="page-header"><h1>My Profile</h1></div>
    <div class="card" style="max-width:600px;margin:0 auto">
      ${successMsg ? `<div class="alert alert-success">${successMsg}</div>` : ''}
      ${errors.length ? `<div class="alert alert-error">${errors.map(e=>e.msg).join('<br>')}</div>` : ''}
      <div style="text-align:center;margin-bottom:2rem">
        <div class="avatar-large">${user.name.split(' ').map(n=>n[0]).join('').toUpperCase()}</div>
        <h2>${user.name}</h2>
        <p style="color:var(--text-muted)">${user.email}</p>
      </div>
      <form action="/auth/profile" method="POST">
        <div class="form-group"><label>Full Name</label>
          <input type="text" name="name" value="${user.name}" required></div>
        <hr style="margin:1.5rem 0;border-color:var(--border)">
        <h3>Change Password</h3>
        <div class="form-group"><label>Current Password</label>
          <input type="password" name="currentPassword" placeholder="Leave blank to keep current"></div>
        <div class="form-group"><label>New Password</label>
          <input type="password" name="newPassword" placeholder="Min. 6 characters" minlength="6"></div>
        <div class="form-actions">
          <a href="/dashboard" class="btn btn-outline">Cancel</a>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </div>
      </form>
    </div>
  </div>
  <script src="/js/main.js"></script>
</body>
</html>`;

module.exports = { showLogin, login, showRegister, register, logout, showProfile, updateProfile, renderNavbar };
