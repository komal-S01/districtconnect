const router = require('express').Router();
const Project = require('../models/Project');
const AdminFile = require('../models/AdminFile');
const { OPEN_STATUSES } = require('../models/AdminFile');
const Action = require('../models/Action');
const Asset = require('../models/Asset');
const Feedback = require('../models/Feedback');
const Department = require('../models/Department');
const ActivityLog = require('../models/ActivityLog');
const { protect } = require('../middleware/auth');
const { asyncHandler, deptScope, deptId } = require('../utils/helpers');

router.use(protect);

const DAY = 86400000;
const daysBetween = (a, b) => Math.floor((a - b) / DAY);

const fileScope = (req) =>
  req.user.role === 'admin' ? {} : { $or: [{ department: deptId(req.user) }, { currentOfficer: req.user._id }] };
const actionScope = (req) => {
  if (req.user.role === 'admin') return {};
  const or = [{ assignedTo: req.user._id }, { assignedBy: req.user._id }];
  if (req.user.role === 'officer') or.push({ department: deptId(req.user) });
  return { $or: or };
};
const fbScope = (req) => {
  if (req.user.role === 'admin') return {};
  if (req.user.role === 'officer') return { $or: [{ department: deptId(req.user) }, { assignedTo: req.user._id }] };
  return { assignedTo: req.user._id };
};

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * DAY);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const pScope = deptScope(req);
    const fScope = fileScope(req);
    const aScope = actionScope(req);
    const openActions = { ...aScope, status: { $ne: 'resolved' } };
    const openFiles = { ...fScope, status: { $in: OPEN_STATUSES } };

    const [
      projectStatus,
      projectTotals,
      deptProjects,
      deptActions,
      departments,
      filesOpen,
      filesOverdue,
      filesWithMe,
      filesResolvedMonth,
      actionsOpen,
      actionsOverdue,
      actionsDueWeek,
      actionsMine,
      feedbackOpen,
      assetsTotal,
      assetsDue,
      assetsPoor,
      delayedProjects,
      overdueActions,
      overdueFiles,
      recentActivity,
    ] = await Promise.all([
      Project.aggregate([{ $match: pScope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Project.aggregate([
        { $match: pScope },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            approved: { $sum: '$budget.approved' },
            spent: { $sum: '$budget.spent' },
            avgProgress: { $avg: '$progress' },
          },
        },
      ]),
      Project.aggregate([
        { $match: pScope },
        {
          $group: {
            _id: '$department',
            projects: { $sum: 1 },
            avgProgress: { $avg: '$progress' },
            delayed: { $sum: { $cond: [{ $eq: ['$status', 'delayed'] }, 1, 0] } },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          },
        },
      ]),
      Action.aggregate([
        { $match: openActions },
        {
          $group: {
            _id: '$department',
            open: { $sum: 1 },
            overdue: { $sum: { $cond: [{ $lt: ['$dueDate', now] }, 1, 0] } },
          },
        },
      ]),
      Department.find(pScope.department ? { _id: pScope.department } : {}).select('name code').lean(),
      AdminFile.countDocuments(openFiles),
      AdminFile.countDocuments({ ...openFiles, dueDate: { $lt: now } }),
      AdminFile.countDocuments({ currentOfficer: req.user._id, status: { $in: OPEN_STATUSES } }),
      AdminFile.countDocuments({ ...fScope, status: { $in: ['resolved', 'closed'] }, closedAt: { $gte: monthStart } }),
      Action.countDocuments(openActions),
      Action.countDocuments({ ...openActions, dueDate: { $lt: now } }),
      Action.countDocuments({ ...openActions, dueDate: { $gte: now, $lte: weekAhead } }),
      Action.countDocuments({ assignedTo: req.user._id, status: { $ne: 'resolved' } }),
      Feedback.countDocuments({ ...fbScope(req), status: { $in: ['submitted', 'acknowledged', 'assigned'] } }),
      Asset.countDocuments(pScope),
      Asset.countDocuments({ ...pScope, nextInspectionDue: { $lte: weekAhead } }),
      Asset.countDocuments({ ...pScope, condition: { $in: ['poor', 'unusable'] } }),
      Project.find({ ...pScope, status: 'delayed' })
        .select('code title endDate progress department')
        .populate('department', 'code')
        .sort('endDate')
        .limit(10)
        .lean(),
      Action.find({ ...openActions, dueDate: { $lt: now } })
        .select('title dueDate priority assignedTo department')
        .populate('assignedTo', 'name')
        .populate('department', 'code')
        .sort('dueDate')
        .limit(10)
        .lean(),
      AdminFile.find({ ...openFiles, dueDate: { $lt: now } })
        .select('fileNo subject dueDate priority currentOfficer department')
        .populate('currentOfficer', 'name')
        .populate('department', 'code')
        .sort('dueDate')
        .limit(10)
        .lean(),
      req.user.role === 'admin'
        ? ActivityLog.find().sort('-createdAt').limit(8).lean()
        : ActivityLog.find({ user: req.user._id }).sort('-createdAt').limit(8).lean(),
    ]);

    const byStatus = Object.fromEntries(projectStatus.map((s) => [s._id, s.count]));
    const totals = projectTotals[0] || { total: 0, approved: 0, spent: 0, avgProgress: 0 };

    const deptRows = departments
      .map((d) => {
        const p = deptProjects.find((x) => String(x._id) === String(d._id)) || {};
        const a = deptActions.find((x) => String(x._id) === String(d._id)) || {};
        return {
          _id: d._id,
          name: d.name,
          code: d.code,
          projects: p.projects || 0,
          completed: p.completed || 0,
          delayed: p.delayed || 0,
          avgProgress: Math.round(p.avgProgress || 0),
          openActions: a.open || 0,
          overdueActions: a.overdue || 0,
        };
      })
      .sort((x, y) => y.delayed + y.overdueActions - (x.delayed + x.overdueActions));

    const attention = [
      ...delayedProjects.map((p) => ({
        kind: 'project',
        id: p._id,
        ref: p.code,
        title: p.title,
        detail: `${p.progress}% complete · ${p.department?.code || ''}`,
        dueDate: p.endDate,
        daysOverdue: daysBetween(now, p.endDate),
      })),
      ...overdueActions.map((a) => ({
        kind: 'action',
        id: a._id,
        ref: a.priority,
        title: a.title,
        detail: `With ${a.assignedTo?.name || 'unassigned'} · ${a.department?.code || ''}`,
        dueDate: a.dueDate,
        daysOverdue: daysBetween(now, a.dueDate),
      })),
      ...overdueFiles.map((f) => ({
        kind: 'file',
        id: f._id,
        ref: f.fileNo,
        title: f.subject,
        detail: `With ${f.currentOfficer?.name || 'unassigned'} · ${f.priority} priority`,
        dueDate: f.dueDate,
        daysOverdue: daysBetween(now, f.dueDate),
      })),
    ]
      .sort((a, b) => b.daysOverdue - a.daysOverdue)
      .slice(0, 12);

    res.json({
      projects: {
        total: totals.total,
        byStatus,
        budgetApproved: totals.approved,
        budgetSpent: totals.spent,
        avgProgress: Math.round(totals.avgProgress || 0),
      },
      files: { open: filesOpen, overdue: filesOverdue, withMe: filesWithMe, resolvedThisMonth: filesResolvedMonth },
      actions: { open: actionsOpen, overdue: actionsOverdue, dueThisWeek: actionsDueWeek, mine: actionsMine },
      feedback: { open: feedbackOpen },
      assets: { total: assetsTotal, dueInspection: assetsDue, poor: assetsPoor },
      departments: deptRows,
      attention,
      recentActivity,
    });
  })
);

/** Items that need this user's attention now. */
router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const soon = new Date(now.getTime() + 3 * DAY);
    const week = new Date(now.getTime() - 7 * DAY);

    const [actions, files, feedback] = await Promise.all([
      Action.find({ assignedTo: req.user._id, status: { $ne: 'resolved' }, dueDate: { $lte: soon } })
        .select('title dueDate')
        .sort('dueDate')
        .limit(15)
        .lean(),
      AdminFile.find({ currentOfficer: req.user._id, status: { $in: OPEN_STATUSES } })
        .select('fileNo subject dueDate updatedAt')
        .sort('-updatedAt')
        .limit(15)
        .lean(),
      req.user.role === 'field'
        ? []
        : Feedback.find({ ...fbScope(req), status: 'submitted', createdAt: { $gte: week } })
            .select('ticketNo category createdAt')
            .sort('-createdAt')
            .limit(10)
            .lean(),
    ]);

    const items = [
      ...actions.map((a) => ({
        kind: 'action',
        id: a._id,
        title: a.title,
        detail: a.dueDate < now ? `Overdue by ${daysBetween(now, a.dueDate) || 1} day(s)` : 'Due within 3 days',
        severity: a.dueDate < now ? 'high' : 'medium',
        at: a.dueDate,
      })),
      ...files.map((f) => ({
        kind: 'file',
        id: f._id,
        title: `${f.fileNo}: ${f.subject}`,
        detail: f.dueDate && f.dueDate < now ? 'File is past its due date' : 'File is with you',
        severity: f.dueDate && f.dueDate < now ? 'high' : 'low',
        at: f.updatedAt,
      })),
      ...feedback.map((f) => ({
        kind: 'feedback',
        id: f._id,
        title: `New public feedback ${f.ticketNo}`,
        detail: f.category,
        severity: 'medium',
        at: f.createdAt,
      })),
    ];
    res.json(items);
  })
);

module.exports = router;
