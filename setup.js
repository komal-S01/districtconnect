const router = require('express').Router();
const User = require('../models/User');
const { asyncHandler } = require('../utils/helpers');

/**
 * One-time sample data loader for hosted deployments.
 * Open /api/setup/seed?key=YOUR_SEED_KEY in a browser.
 * Works only when the SEED_KEY variable is set AND the database has no users,
 * so it can never wipe real data. Remove SEED_KEY after use.
 */
router.get(
  '/seed',
  asyncHandler(async (req, res) => {
    const key = process.env.SEED_KEY;
    if (!key || req.query.key !== key) return res.status(403).json({ message: 'Not allowed.' });
    if (await User.estimatedDocumentCount()) {
      return res.status(409).json({ message: 'Database already has data. Nothing was changed.' });
    }
    const { seedDatabase } = require('../seed');
    await seedDatabase();
    res.json({ message: 'Sample data loaded. Sign in with admin@districtconnect.local / Admin@123, then remove SEED_KEY in Vercel.' });
  })
);

module.exports = router;
