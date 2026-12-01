const router = require('express').Router();
const Feedback = require('../models/Feedback');
const { STATUSES } = require('../models/Feedback');
const Action = require('../models/Action');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler, HttpError, deptId, escapeRegex } = require('../utils/helpers');
const { logActivity } = require('../utils/activity');

router.use(protect);

const fbScope = (req) => {
  if (req.user.role === 'admin') return {};
  if (req.user.role === 'officer') return { $or: [{ department: deptId(req.user) }, { assignedTo: req.user._id }] };
  return { assignedTo: req.user._id };
};

const populate = (q) =>
  q
    .populate('project', 'code title location')
    .populate('department', 'name code')
    .populate('assignedTo', 'name designation')
    .populate('history.by', 'name')
    .populate('action', 'status dueDate');

async function loadFeedback(req) {
  const fb = await populate(Feedback.findOne({ _id: req.params.id, ...fbScope(req) }));
  if (!fb) throw new HttpError(404, 'Feedback not found or not in your department.');
  return fb;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const and = [fbScope(req)];
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.open === 'true') filter.status = { $in: ['submitted', 'acknowledged', 'assigned'] };
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      and.push({ $or: [{ ticketNo: rx }, { description: rx }, { location: rx }, { name: rx }] });
    }
    filter.$and = and;
    const list = await Feedback.find(filter)
      .select('-history')
      .populate('project', 'code title')
      .populate('department', 'name code')
      .populate('assignedTo', 'name')
      .sort('-createdAt')
      .limit(500);
    res.json(list);
  })
);

router.get('/:id', asyncHandler(async (req, res) => res.json(await loadFeedback(req))));

/**
 * Move a feedback item along: acknowledge, assign (creates a follow-up action),
 * resolve or reject. The note is shown to the citizen when they track the ticket.
 */
router.post(
  '/:id/status',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const fb = await loadFeedback(req);
    const { status, note, assignedTo, dueDate } = req.body;
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Choose a valid status.');
    if (['resolved', 'rejected'].includes(status) && !note)
      throw new HttpError(400, 'Add a note for the citizen explaining the outcome.');

    if (status === 'assigned') {
      const assignee = await User.findById(assignedTo);
      if (!assignee || !assignee.active) throw new HttpError(400, 'Choose an officer to assign this to.');
      const action = await Action.create({
        title: `Public feedback ${fb.ticketNo}: ${fb.category}`,
        description: fb.description,
        priority: 'medium',
        department: assignee.department || fb.department?._id || deptId(req.user),
        assignedTo: assignee._id,
        assignedBy: req.user._id,
        dueDate: dueDate || new Date(Date.now() + 7 * 86400000),
        linked: { kind: 'Feedback', id: fb._id, label: `${fb.ticketNo} ${fb.location || ''}`.trim() },
      });
      fb.assignedTo = assignee._id;
      fb.department = action.department;
      fb.action = action._id;
    }

    fb.status = status;
    fb.history.push({ status, note: note || defaultNote(status), by: req.user._id });
    await fb.save();
    await logActivity(req, 'status', 'Feedback', fb._id, `${fb.ticketNo}: ${status}`);
    res.json(await loadFeedback(req));
  })
);

function defaultNote(status) {
  return {
    acknowledged: 'Your feedback has been received and is being reviewed.',
    assigned: 'An officer has been assigned to look into this.',
  }[status];
}

module.exports = router;
