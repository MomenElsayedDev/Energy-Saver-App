// middleware/errorHandler.js
// Global error handling middleware

/**
 * 404 Not Found handler
 */
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.status = 404;
  next(error);
};

/**
 * Global error handler
 * Returns JSON for API routes, HTML page for browser routes
 */
const errorHandler = (err, req, res, next) => {
  const statusCode = err.status || err.statusCode || 500;
  const isDev = process.env.NODE_ENV === 'development';

  // Log error details
  if (statusCode >= 500) {
    console.error('❌ Server Error:', err.message);
    if (isDev) console.error(err.stack);
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({
      success: false,
      error: 'Validation Error',
      details: messages,
    });
  }

  // Handle Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return res.status(400).json({
      success: false,
      error: `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`,
    });
  }

  // Handle Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: 'Invalid ID format',
    });
  }

  // API routes - return JSON
  if (req.path.startsWith('/api/')) {
    return res.status(statusCode).json({
      success: false,
      error: err.message || 'Internal Server Error',
      ...(isDev && { stack: err.stack }),
    });
  }

  // Browser routes - render error page
  res.status(statusCode);
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Error ${statusCode}</title>
      <style>
        body { font-family: 'Segoe UI', sans-serif; display: flex; align-items: center;
          justify-content: center; min-height: 100vh; margin: 0;
          background: #0f172a; color: #e2e8f0; }
        .error-box { text-align: center; padding: 2rem; }
        h1 { font-size: 6rem; margin: 0; color: #22d3ee; }
        h2 { font-size: 1.5rem; margin: 0.5rem 0; }
        p { color: #94a3b8; }
        a { color: #22d3ee; text-decoration: none; padding: 0.75rem 1.5rem;
          border: 1px solid #22d3ee; border-radius: 8px; display: inline-block; margin-top: 1rem; }
      </style>
    </head>
    <body>
      <div class="error-box">
        <h1>${statusCode}</h1>
        <h2>${err.message || 'Something went wrong'}</h2>
        <p>${statusCode === 404 ? 'The page you are looking for does not exist.' : 'An unexpected error occurred.'}</p>
        <a href="/dashboard">← Go to Dashboard</a>
      </div>
    </body>
    </html>
  `);
};

module.exports = { notFound, errorHandler };
