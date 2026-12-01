const router = require('express').Router();
const AdminFile = require('../models/AdminFile');
const { OPEN_STATUSES, STATUSES } = require('../models/AdminFile');
const Department = require('../models/Department');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { asyncHandler, HttpError, deptId, pick, escapeRegex, fileMeta } = require('../utils/helpers');
const { nextSeq, pad } = require('../utils/counter');
const { logActivity } = require('../utils/activity');

router.use(protect);

/** Files a user may see: own department's files, plus anything currently with them. */
const fileScope = (req) =>
  req.user.role === 'admin' ? {} : { $or: [{ department: deptId(req.user) }, { currentOfficer: req.user._id }] };

const populateDetail = (q) =>
  q
    .populate('department', 'name code')
    .populate('currentOfficer', 'name designation')
    .populate('createdBy', 'name')
    .populate('movements.from', 'name designation')
    .populate('movements.to', 'name designation')
    .populate('movements.toDepartment', 'name code');

async function loadFile(req) {
  const file = await populateDetail(AdminFile.findById(req.params.id));
  if (!file) throw new HttpError(404, 'File not found.');
  const me = String(req.user._id);
  const visible =
    req.user.role === 'admin' ||
    String(file.department._id) === String(deptId(req.user)) ||
    (file.currentOfficer && String(file.currentOfficer._id) === me) ||
    file.movements.some((m) => (m.from && String(m.from._id) === me) || (m.to && String(m.to._id) === me));
  if (!visible) throw new HttpError(403, 'You do not have access to this file.');
  return file;
}

/** Only the officer holding the file (or an admin / officer of its department) can move it. */
function assertCanAct(req, file) {
  const holds = file.currentOfficer && String(file.currentOfficer._id) === String(req.user._id);
  const deptOfficer = req.user.role === 'officer' && String(file.department._id) === String(deptId(req.user));
  if (!(req.user.role === 'admin' || holds || deptOfficer))
    throw new HttpError(403, 'Only the officer currently holding this file can do this.');
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    const and = [fileScope(req)];
    const { status, priority, q, mine, overdue, department, open } = req.query;
    if (status) filter.status = status;
    if (open === 'true') filter.status = { $in: OPEN_STATUSES };
    if (priority) filter.priority = priority;
    if (mine === 'true') filter.currentOfficer = req.user._id;
    if (department && req.user.role === 'admin') filter.department = department;
    if (overdue === 'true') {
      filter.dueDate = { $lt: new Date() };
      filter.status = { $in: OPEN_STATUSES };
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      and.push({ $or: [{ fileNo: rx }, { subject: rx }, { category: rx }, { source: rx }] });
    }
    filter.$and = and;
    const files = await AdminFile.find(filter)
      .select('-movements -attachments')
      .populate('department', 'name code')
      .populate('currentOfficer', 'name designation')
      .sort({ updatedAt: -1 })
      .limit(500);
    res.json(files);
  })
);

router.post(
  '/',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, ['subject', 'description', 'category', 'source', 'priority', 'dueDate', 'receivedOn']);
    data.department = req.user.role === 'admin' ? req.body.department : deptId(req.user);
    const dept = await Department.findById(data.department);
    if (!dept) throw new HttpError(400, 'Choose a valid department.');

    const holder = req.body.currentOfficer || req.user._id;
    const year = new Date().getFullYear();
    data.fileNo = `KHG/${dept.code}/${year}/${pad(await nextSeq(`file-${year}`))}`;
    data.currentOfficer = holder;
    data.createdBy = req.user._id;
    data.movements = [{ action: 'created', from: req.user._id, to: holder, toDepartment: dept._id, remark: req.body.remark || 'File opened' }];

    const file = await AdminFile.create(data);
    await logActivity(req, 'create', 'AdminFile', file._id, `${file.fileNo} ${file.subject}`);
    res.status(201).json(file);
  })
);

router.get('/:id', asyncHandler(async (req, res) => res.json(await loadFile(req))));

router.post(
  '/:id/forward',
  asyncHandler(async (req, res) => {
    const file = await loadFile(req);
    assertCanAct(req, file);
    if (['resolved', 'closed'].includes(file.status)) throw new HttpError(400, 'Reopen the file before forwarding it.');
    const target = await User.findById(req.body.to);
    if (!target || !target.active) throw new HttpError(400, 'Choose an active officer to forward to.');
    if (!req.body.remark) throw new HttpError(400, 'Add a noting/remark explaining why the file is forwarded.');

    const action = req.body.returned === true || req.body.returned === 'true' ? 'returned' : 'forwarded';
    file.movements.push({
      action,
      from: req.user._id,
      to: target._id,
      toDepartment: target.department || file.department._id,
      remark: req.body.remark,
    });
    file.currentOfficer = target._id;
    if (target.department) file.department = target.department;
    file.status = 'forwarded';
    await file.save();
    await logActivity(req, action, 'AdminFile', file._id, `${file.fileNo} → ${target.name}`);
    res.json(await loadFile(req));
  })
);

router.post(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const file = await loadFile(req);
    assertCanAct(req, file);
    const { status, remark } = req.body;
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Choose a valid status.');
    if (['resolved', 'closed'].includes(status) && !remark) throw new HttpError(400, 'Record the decision before resolving the file.');
    file.status = status;
    file.closedAt = ['resolved', 'closed'].includes(status) ? new Date() : undefined;
    file.movements.push({ action: 'status', from: req.user._id, status, remark });
    await file.save();
    await logActivity(req, 'status', 'AdminFile', file._id, `${file.fileNo}: ${status}`);
    res.json(await loadFile(req));
  })
);

router.post(
  '/:id/remarks',
  asyncHandler(async (req, res) => {
    const file = await loadFile(req);
    if (!req.body.remark) throw new HttpError(400, 'Write a remark first.');
    file.movements.push({ action: 'remark', from: req.user._id, remark: req.body.remark });
    await file.save();
    await logActivity(req, 'remark', 'AdminFile', file._id, file.fileNo);
    res.json(await loadFile(req));
  })
);

router.post(
  '/:id/attachments',
  upload.array('files', 5),
  asyncHandler(async (req, res) => {
    const file = await loadFile(req);
    if (!req.files || !req.files.length) throw new HttpError(400, 'Choose at least one file to attach.');
    file.attachments.push(...req.files.map(fileMeta));
    file.movements.push({ action: 'attachment', from: req.user._id, remark: req.files.map((f) => f.originalname).join(', ') });
    await file.save();
    await logActivity(req, 'attach', 'AdminFile', file._id, file.fileNo);
    res.json(await loadFile(req));
  })
);

module.exports = router;
