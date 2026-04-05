// middleware/validate.js
// Request validation middleware using express-validator

const { validationResult, body } = require('express-validator');

/**
 * Run validation and return errors if any
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    // API request - return JSON
    if (req.path.startsWith('/api/') || req.headers['content-type']?.includes('application/json')) {
      return res.status(400).json({
        success: false,
        errors: errors.array().map(e => ({ field: e.path, message: e.msg })),
      });
    }
    // Form submission - redirect back with errors in session
    req.session.formErrors = errors.array();
    req.session.formData = req.body;
    return res.redirect('back');
  }
  next();
};

// Auth validation rules
const authValidation = {
  register: [
    body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('confirmPassword').custom((value, { req }) => {
      if (value !== req.body.password) throw new Error('Passwords do not match');
      return true;
    }),
  ],
  login: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
};

// Device validation rules
const deviceValidation = {
  create: [
    body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Device name is required (max 100 chars)'),
    body('category').isIn(['HVAC', 'Lighting', 'Appliances', 'Electronics', 'EV Charging', 'Water Heating', 'Cooking', 'Other'])
      .withMessage('Invalid category'),
    body('wattage').isFloat({ min: 0 }).withMessage('Wattage must be a positive number'),
    body('dailyUsageHours').optional().isFloat({ min: 0, max: 24 }).withMessage('Daily usage must be 0-24 hours'),
    body('location').optional().trim().isLength({ max: 100 }).withMessage('Location too long'),
  ],
  update: [
    body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Device name required'),
    body('wattage').optional().isFloat({ min: 0 }).withMessage('Wattage must be positive'),
    body('dailyUsageHours').optional().isFloat({ min: 0, max: 24 }).withMessage('Daily usage must be 0-24 hours'),
  ],
};

// Energy entry validation rules
const energyValidation = {
  create: [
    body('date').isISO8601().withMessage('Valid date is required'),
    body('kwh').isFloat({ min: 0 }).withMessage('kWh must be a positive number'),
    body('category').optional().isIn([
      'HVAC', 'Lighting', 'Appliances', 'Electronics',
      'EV Charging', 'Water Heating', 'Cooking', 'Other', 'Total'
    ]).withMessage('Invalid category'),
    body('notes').optional().isLength({ max: 500 }).withMessage('Notes too long'),
  ],
};

// Kanban task validation rules
const kanbanValidation = {
  create: [
    body('title').trim().isLength({ min: 1, max: 150 }).withMessage('Task title is required'),
    body('status').optional().isIn(['backlog', 'todo', 'in-progress', 'done']).withMessage('Invalid status'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid priority'),
    body('description').optional().isLength({ max: 1000 }).withMessage('Description too long'),
  ],
};

module.exports = { validate, authValidation, deviceValidation, energyValidation, kanbanValidation };
