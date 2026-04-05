// routes/auth.js
const express = require('express');
const router = express.Router();
const {
  showLogin, login, showRegister, register, logout, showProfile, updateProfile,
} = require('../controllers/authController');
const { requireAuth, requireGuest } = require('../middleware/auth');
const { authValidation, validate } = require('../middleware/validate');

// Public routes (guest only)
router.get('/login', requireGuest, showLogin);
router.post('/login', requireGuest, authValidation.login, validate, login);
router.get('/register', requireGuest, showRegister);
router.post('/register', requireGuest, authValidation.register, validate, register);

// Protected routes
router.get('/logout', requireAuth, logout);
router.get('/profile', requireAuth, showProfile);
router.post('/profile', requireAuth, updateProfile);

module.exports = router;
