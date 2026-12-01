const ActivityLog = require('../models/ActivityLog');

/** Records who did what. Never throws – logging must not break a request. */
async function logActivity(req, action, entity, entityId, details = '') {
  try {
    await ActivityLog.create({
      user: req.user ? req.user._id : undefined,
      userName: req.user ? req.user.name : 'Public',
      action,
      entity,
      entityId,
      details,
      ip: req.ip,
    });
  } catch (e) {
    console.error('Activity log failed:', e.message);
  }
}

module.exports = { logActivity };
