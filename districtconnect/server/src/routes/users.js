const router = require('express').Router();
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler, HttpError, pick } = require('../utils/helpers');
const { logActivity } = require('../utils/activity');

router.use(protect);

/** Lightweight list for "assign to" / "forward to" pickers – available to all staff. */
router.get(
  '/directory',
  asyncHandler(async (req, res) => {
    const filter = { active: true };
    if (req.query.department) filter.department = req.query.department;
    const users = await User.find(filter)
      .select('name role designation department')
      .populate('department', 'name code')
      .sort('name');
    res.json(users);
  })
);

router.get(
  '/',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const users = await User.find().populate('department', 'name code').sort('name');
    res.json(users);
  })
);

router.post(
  '/',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, ['name', 'email', 'password', 'role', 'department', 'designation', 'phone']);
    if (!data.password || data.password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
    if (data.role !== 'admin' && !data.department) throw new HttpError(400, 'Choose a department for this user.');
    const user = await User.create(data);
    await logActivity(req, 'create', 'User', user._id, `${user.name} (${user.role})`);
    res.status(201).json(user.toSafeJSON());
  })
);

router.put(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'User not found.');
    Object.assign(user, pick(req.body, ['name', 'email', 'role', 'department', 'designation', 'phone']));
    if (typeof req.body.active === 'boolean') {
      if (String(user._id) === String(req.user._id) && !req.body.active)
        throw new HttpError(400, 'You cannot deactivate your own account.');
      user.active = req.body.active;
    }
    if (req.body.password) {
      if (req.body.password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
      user.password = req.body.password;
    }
    await user.save();
    await logActivity(req, 'update', 'User', user._id, user.name);
    res.json(user.toSafeJSON());
  })
);

module.exports = router;
