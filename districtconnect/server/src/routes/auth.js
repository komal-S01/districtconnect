const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../utils/helpers');
const { logActivity } = require('../utils/activity');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) throw new HttpError(400, 'Enter your email and password.');

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !(await user.matchPassword(password))) throw new HttpError(401, 'Email or password is incorrect.');
    if (!user.active) throw new HttpError(403, 'This account has been deactivated. Contact the district administrator.');

    user.lastLoginAt = new Date();
    await user.save();
    await user.populate('department', 'name code');
    req.user = user;
    await logActivity(req, 'login', 'User', user._id);

    res.json({ token: signToken(user), user: user.toSafeJSON() });
  })
);

router.get('/me', protect, (req, res) => res.json({ user: req.user.toSafeJSON() }));

router.put(
  '/password',
  protect,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || newPassword.length < 8) throw new HttpError(400, 'New password must be at least 8 characters.');
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.matchPassword(currentPassword || ''))) throw new HttpError(400, 'Current password is incorrect.');
    user.password = newPassword;
    await user.save();
    await logActivity(req, 'change_password', 'User', user._id);
    res.json({ message: 'Password changed.' });
  })
);

module.exports = router;
