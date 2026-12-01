const router = require('express').Router();
const Department = require('../models/Department');
const User = require('../models/User');
const Project = require('../models/Project');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler, HttpError, pick } = require('../utils/helpers');
const { logActivity } = require('../utils/activity');

router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => res.json(await Department.find().sort('name')))
);

router.post(
  '/',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const dept = await Department.create(pick(req.body, ['name', 'code', 'head', 'description']));
    await logActivity(req, 'create', 'Department', dept._id, dept.name);
    res.status(201).json(dept);
  })
);

router.put(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const dept = await Department.findByIdAndUpdate(req.params.id, pick(req.body, ['name', 'code', 'head', 'description']), {
      new: true,
      runValidators: true,
    });
    if (!dept) throw new HttpError(404, 'Department not found.');
    await logActivity(req, 'update', 'Department', dept._id, dept.name);
    res.json(dept);
  })
);

router.delete(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const [users, projects] = await Promise.all([
      User.countDocuments({ department: req.params.id }),
      Project.countDocuments({ department: req.params.id }),
    ]);
    if (users || projects)
      throw new HttpError(400, `This department still has ${users} user(s) and ${projects} project(s). Move them first.`);
    await Department.findByIdAndDelete(req.params.id);
    await logActivity(req, 'delete', 'Department', req.params.id);
    res.json({ message: 'Department deleted.' });
  })
);

module.exports = router;
