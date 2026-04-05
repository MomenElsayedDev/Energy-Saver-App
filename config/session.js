// config/session.js
// Session configuration for express-session with MongoDB store

const session = require('express-session');
const MongoStore = require('connect-mongo');

/**
 * Configure express-session with MongoDB persistent store
 * Sessions expire after 7 days of inactivity
 */
const sessionConfig = {
  secret: process.env.SESSION_SECRET || 'energy-saver-secret-key',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions',
    ttl: 7 * 24 * 60 * 60, // 7 days in seconds
    autoRemove: 'native',
  }),
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    sameSite: 'lax',
  },
  name: 'energysaver.sid',
};

module.exports = session(sessionConfig);
