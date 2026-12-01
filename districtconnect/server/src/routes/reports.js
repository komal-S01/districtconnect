const router = require('express').Router();
const Project = require('../models/Project');
const AdminFile = require('../models/AdminFile');
const { OPEN_STATUSES } = require('../models/AdminFile');
const Action = require('../models/Action');
const Department = require('../models/Department');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler, deptScope } = require('../utils/helpers');

router.use(protect, authorize('admin', 'officer'));

const DAY = 86400000;

router.get(
  '/department-performance',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const scope = deptScope(req);
    const [departments, projects, files, actions] = await Promise.all([
      Department.find(scope.department ? { _id: scope.department } : {}).sort('name').lean(),
      Project.aggregate([
        { $match: scope },
        {
          $group: {
            _id: '$department',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            delayed: { $sum: { $cond: [{ $eq: ['$status', 'delayed'] }, 1, 0] } },
            avgProgress: { $avg: '$progress' },
            approved: { $sum: '$budget.approved' },
            spent: { $sum: '$budget.spent' },
          },
        },
      ]),
      AdminFile.aggregate([
        { $match: { ...scope, status: { $in: OPEN_STATUSES } } },
        {
          $group: {
            _id: '$department',
            open: { $sum: 1 },
            overdue: { $sum: { $cond: [{ $lt: ['$dueDate', now] }, 1, 0] } },
          },
        },
      ]),
      Action.aggregate([
        { $match: scope },
        {
          $group: {
            _id: '$department',
            total: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
            overdue: {
              $sum: { $cond: [{ $and: [{ $ne: ['$status', 'resolved'] }, { $lt: ['$dueDate', now] }] }, 1, 0] },
            },
            resolvedOnTime: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$status', 'resolved'] }, { $lte: ['$resolution.at', '$dueDate'] }] }, 1, 0],
              },
            },
          },
        },
      ]),
    ]);

    const find = (arr, id) => arr.find((x) => String(x._id) === String(id)) || {};
    res.json(
      departments.map((d) => {
        const p = find(projects, d._id);
        const f = find(files, d._id);
        const a = find(actions, d._id);
        return {
          department: d.name,
          code: d.code,
          projects: p.total || 0,
          completed: p.completed || 0,
          delayed: p.delayed || 0,
          avgProgress: Math.round(p.avgProgress || 0),
          budgetApproved: p.approved || 0,
          budgetSpent: p.spent || 0,
          openFiles: f.open || 0,
          overdueFiles: f.overdue || 0,
          actions: a.total || 0,
          actionsResolved: a.resolved || 0,
          actionsOverdue: a.overdue || 0,
          onTimeRate: a.resolved ? Math.round((a.resolvedOnTime / a.resolved) * 100) : null,
        };
      })
    );
  })
);

router.get(
  '/pending-actions',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const rows = await Action.aggregate([
      { $match: { ...deptScope(req), status: { $ne: 'resolved' } } },
      {
        $group: {
          _id: '$assignedTo',
          open: { $sum: 1 },
          overdue: { $sum: { $cond: [{ $lt: ['$dueDate', now] }, 1, 0] } },
          oldestDue: { $min: '$dueDate' },
        },
      },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $lookup: { from: 'departments', localField: 'user.department', foreignField: '_id', as: 'dept' } },
      {
        $project: {
          officer: '$user.name',
          designation: '$user.designation',
          department: { $ifNull: [{ $arrayElemAt: ['$dept.name', 0] }, '—'] },
          open: 1,
          overdue: 1,
          oldestDue: 1,
        },
      },
      { $sort: { overdue: -1, open: -1 } },
    ]);
    res.json(rows.map((r) => ({ ...r, maxDaysOverdue: r.oldestDue < now ? Math.floor((now - r.oldestDue) / DAY) : 0 })));
  })
);

router.get(
  '/delayed-projects',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const list = await Project.find({ ...deptScope(req), status: 'delayed' })
      .select('code title scheme location endDate progress budget department officer')
      .populate('department', 'name code')
      .populate('officer', 'name')
      .sort('endDate')
      .lean();
    res.json(list.map((p) => ({ ...p, daysDelayed: Math.max(0, Math.floor((now - p.endDate) / DAY)) })));
  })
);

router.get(
  '/overdue-files',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const list = await AdminFile.find({ ...deptScope(req), status: { $in: OPEN_STATUSES }, dueDate: { $lt: now } })
      .select('fileNo subject priority dueDate status department currentOfficer')
      .populate('department', 'name code')
      .populate('currentOfficer', 'name designation')
      .sort('dueDate')
      .lean();
    res.json(list.map((f) => ({ ...f, daysOverdue: Math.floor((now - f.dueDate) / DAY) })));
  })
);

module.exports = router;
