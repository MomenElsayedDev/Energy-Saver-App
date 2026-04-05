// server.js
// Application entry point — boots the server, connects to MongoDB

'use strict';

require('dotenv').config();

const connectDB = require('./config/database');
const createApp = require('./app');

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

/**
 * Start the Energy Saver application server
 */
const startServer = async () => {
  try {
    // Connect to MongoDB first
    await connectDB();

    // Create the Express app
    const app = createApp();

    // Start listening
    const server = app.listen(PORT, HOST, () => {
      console.log('\n🚀 Energy Saver App is running!');
      console.log(`   Local:   http://localhost:${PORT}`);
      console.log(`   Network: http://${HOST}:${PORT}`);
      console.log(`   Mode:    ${process.env.NODE_ENV || 'development'}`);
      console.log('\n📋 Available routes:');
      console.log('   /auth/login      — Sign in');
      console.log('   /auth/register   — Create account');
      console.log('   /dashboard       — Energy analytics');
      console.log('   /devices         — Device management');
      console.log('   /energy          — Energy log');
      console.log('   /kanban          — Task board');
      console.log('   /settings        — User preferences\n');
    });

    // Graceful shutdown handlers
    const gracefulShutdown = (signal) => {
      console.log(`\n⚠️  ${signal} received. Shutting down gracefully...`);
      server.close(() => {
        console.log('✅ HTTP server closed');
        const mongoose = require('mongoose');
        mongoose.connection.close(false, () => {
          console.log('✅ MongoDB connection closed');
          process.exit(0);
        });
      });

      // Force close after 10 seconds
      setTimeout(() => {
        console.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (err) => {
      console.error('❌ Uncaught Exception:', err);
      gracefulShutdown('UNCAUGHT_EXCEPTION');
    });

    return server;

  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

// Boot the application
startServer();
