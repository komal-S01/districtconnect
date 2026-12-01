const router = require('express').Router();
const Action = require('../models/Action');
const User = require('../models/User');
const Feedback = require('../models/Feedback');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { asyncHandler, HttpError, deptId, pick, escapeRegex, fileMeta } = require('../utils/helpers');
const { logActivity } = require('../utils/activity');

router.use(protect);

const actionScope = (req) => {
  if (req.user.role === 'admin') return {};
  const mine = [{ assignedTo: req.user._id }, { assignedBy: req.user._id }];
  if (req.user.role === 'officer') mine.push({ department: deptId(req.user) });
  return { $or: mine };
};

const populate = (q) =>
  q
    .populate('department', 'name code')
    .populate('assignedTo', 'name designation')
    .populate('assignedBy', 'name designation')
    .populate('resolution.by', 'name')
    .populate('comments.by', 'name');

async function loadAction(req) {
  const action = await populate(Action.findById(req.params.id));
  if (!action) throw new HttpError(404, 'Action not found.');
  const me = String(req.user._id);
  const visible =
    req.user.role === 'admin' ||
    String(action.assignedTo?._id) === me ||
    String(action.assignedBy?._id) === me ||
    (req.user.role === 'officer' && String(action.department._id) === String(deptId(req.user)));
  if (!visible) throw new HttpError(403, 'You do not have access to this action.');
  return action;
}

const canManage = (req, action) =>
  req.user.role === 'admin' ||
  String(action.assignedBy?._id) === String(req.user._id) ||
  (req.user.role === 'officer' && String(action.department._id) === String(deptId(req.user)));

const canWork = (req, action) => canManage(req, action) || String(action.assignedTo?._id) === String(req.user._id);

async function syncFeedback(req, action) {
  if (action.linked?.kind !== 'Feedback' || action.status !== 'resolved') return;
  const fb = await Feedback.findById(action.linked.id);
  if (!fb || fb.status === 'resolved') return;
  fb.status = 'resolved';
  fb.history.push({ status: 'resolved', note: action.resolution?.notes || 'The issue has been resolved.', by: req.user._id });
  await fb.save();
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const and = [actionScope(req)];
    const filter = {};
    const { status, priority, mine, overdue, department, q, open } = req.query;
    if (status) filter.status = status;
    if (open === 'true') filter.status = { $ne: 'resolved' };
    if (priority) filter.priority = priority;
    if (mine === 'true') filter.assignedTo = req.user._id;
    if (department && req.user.role === 'admin') filter.department = department;
    if (overdue === 'true') {
      filter.dueDate = { $lt: new Date() };
      filter.status = { $ne: 'resolved' };
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      and.push({ $or: [{ title: rx }, { description: rx }, { 'linked.label': rx }] });
    }
    filter.$and = and;
    const actions = await Action.find(filter)
      .populate('department', 'name code')
      .populate('assignedTo', 'name designation')
      .populate('assignedBy', 'name')
      .sort({ status: 1, dueDate: 1 })
      .limit(500);
    res.json(actions);
  })
);

router.post(
  '/',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, ['title', 'description', 'priority', 'dueDate', 'assignedTo', 'linked']);
    const assignee = await User.findById(data.assignedTo);
    if (!assignee || !assignee.active) throw new HttpError(400, 'Choose an active officer to assign this to.');
    data.department = req.body.department || assignee.department || deptId(req.user);
    if (!data.department) throw new HttpError(400, 'Choose a department.');
    data.assignedBy = req.user._id;
    const action = await Action.create(data);
    await logActivity(req, 'create', 'Action', action._id, `${action.title} → ${assignee.name}`);
    res.status(201).json(action);
  })
);

router.get('/:id', asyncHandler(async (req, res) => res.json(await loadAction(req))));

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const action = await loadAction(req);
    if (!canManage(req, action)) throw new HttpError(403, 'Only the assigning officer can edit this action.');
    Object.assign(action, pick(req.body, ['title', 'description', 'priority', 'dueDate', 'assignedTo']));
    await action.save();
    await logActivity(req, 'update', 'Action', action._id, action.title);
    res.json(await loadAction(req));
  })
);

router.post(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const action = await loadAction(req);
    if (!canWork(req, action)) throw new HttpError(403, 'You cannot change this action.');
    const { status, note } = req.body;
    if (!['open', 'in_progress'].includes(status)) throw new HttpError(400, 'Use "Mark resolved" to resolve an action.');
    if (action.status === 'resolved' && !canManage(req, action)) throw new HttpError(403, 'Only the assigning officer can reopen.');
    action.status = status;
    if (status !== 'resolved') action.resolution = undefined;
    if (note) action.comments.push({ text: note, by: req.user._id });
    await action.save();
    await logActivity(req, 'status', 'Action', action._id, `${action.title}: ${status}`);
    res.json(await loadAction(req));
  })
);

router.post(
  '/:id/resolve',
  upload.array('evidence', 5),
  asyncHandler(async (req, res) => {
    const action = await loadAction(req);
    if (!canWork(req, action)) throw new HttpError(403, 'You cannot resolve this action.');
    if (!req.body.notes) throw new HttpError(400, 'Describe how the matter was resolved.');
    action.status = 'resolved';
    action.resolution = { notes: req.body.notes, evidence: (req.files || []).map(fileMeta), at: new Date(), by: req.user._id };
    await action.save();
    await syncFeedback(req, action);
    await logActivity(req, 'resolve', 'Action', action._id, action.title);
    res.json(await loadAction(req));
  })
);

router.post(
  '/:id/comments',
  asyncHandler(async (req, res) => {
    const action = await loadAction(req);
    if (!req.body.text) throw new HttpError(400, 'Write a comment first.');
    action.comments.push({ text: req.body.text, by: req.user._id });
    await action.save();
    res.json(await loadAction(req));
  })
);

module.exports = router;
