const router = require('express').Router();
const ActivityLog = require('../models/ActivityLog');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.entity) filter.entity = req.query.entity;
    if (req.query.user) filter.user = req.query.user;
    const logs = await ActivityLog.find(filter).sort('-createdAt').limit(Math.min(Number(req.query.limit) || 200, 1000));
    res.json(logs);
  })
);

module.exports = router;
