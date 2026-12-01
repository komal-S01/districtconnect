/**
 * Vercel serverless entry point. Every /api/* request is routed here (see vercel.json)
 * and handled by the same Express app used locally.
 */
const app = require('../server/src/app');
const { connectDB } = require('../server/src/config/db');
const Project = require('../server/src/models/Project');

let lastSweep = 0;

const fail = (res, code, message) => {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ message }));
};

module.exports = async (req, res) => {
  if (!process.env.JWT_SECRET || !(process.env.MONGO_URI || process.env.MONGODB_URI)) {
    return fail(res, 500, 'Server not configured: set MONGODB_URI (or MONGO_URI) and JWT_SECRET in Vercel.');
  }
  try {
    await connectDB();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    return fail(res, 503, 'Database unavailable. Try again shortly.');
  }

  // No long-running timers on serverless: refresh "delayed" projects at most once an hour.
  if (Date.now() - lastSweep > 60 * 60 * 1000) {
    lastSweep = Date.now();
    Project.sweepDelayed().catch((e) => console.error('Delay sweep failed:', e.message));
  }

  return app(req, res);
};
