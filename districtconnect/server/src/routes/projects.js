const router = require('express').Router();
const Project = require('../models/Project');
const Department = require('../models/Department');
const Action = require('../models/Action');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { asyncHandler, HttpError, deptScope, deptId, sameDept, pick, escapeRegex, fileMeta } = require('../utils/helpers');
const { nextSeq, pad } = require('../utils/counter');
const { logActivity } = require('../utils/activity');

router.use(protect);

const EDITABLE = ['title', 'type', 'scheme', 'description', 'officer', 'location', 'budget', 'startDate', 'endDate', 'status', 'isPublic'];

const populateDetail = (q) =>
  q
    .populate('department', 'name code')
    .populate('officer', 'name designation')
    .populate('createdBy', 'name')
    .populate('updates.by', 'name designation')
    .populate('inspections.inspector', 'name designation');

async function loadInScope(req) {
  const project = await populateDetail(Project.findById(req.params.id));
  if (!project) throw new HttpError(404, 'Project not found.');
  if (!sameDept(req, project.department)) throw new HttpError(403, 'This project belongs to another department.');
  return project;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { ...deptScope(req) };
    const { status, type, department, q, block } = req.query;
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (block) filter['location.block'] = block;
    if (department && req.user.role === 'admin') filter.department = department;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { code: rx }, { scheme: rx }, { 'location.village': rx }];
    }
    const projects = await Project.find(filter)
      .select('-updates -inspections')
      .populate('department', 'name code')
      .populate('officer', 'name designation')
      .sort({ updatedAt: -1 })
      .limit(500);
    res.json(projects);
  })
);

router.post(
  '/',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, EDITABLE);
    data.department = req.user.role === 'admin' ? req.body.department : deptId(req.user);
    const dept = await Department.findById(data.department);
    if (!dept) throw new HttpError(400, 'Choose a valid department.');

    const year = new Date().getFullYear();
    data.code = `${dept.code}/${year}/${pad(await nextSeq(`project-${dept.code}-${year}`), 3)}`;
    data.createdBy = req.user._id;
    if (data.status === 'completed') data.progress = 100;

    const project = await Project.create(data);
    await logActivity(req, 'create', 'Project', project._id, `${project.code} ${project.title}`);
    res.status(201).json(project);
  })
);

/** Project with its follow-up actions, as returned to the detail page. */
async function detail(req) {
  const project = await loadInScope(req);
  const actions = await Action.find({ 'linked.kind': 'Project', 'linked.id': project._id })
    .populate('assignedTo', 'name')
    .sort('-createdAt');
  return { ...project.toObject(), actions };
}

router.get('/:id', asyncHandler(async (req, res) => res.json(await detail(req))));

router.put(
  '/:id',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const project = await loadInScope(req);
    Object.assign(project, pick(req.body, EDITABLE));
    if (req.user.role === 'admin' && req.body.department) project.department = req.body.department;
    if (req.body.progress !== undefined) project.progress = Number(req.body.progress);
    await project.save();
    await logActivity(req, 'update', 'Project', project._id, project.code);
    res.json(await detail(req));
  })
);

/** Progress update with optional site photographs (any staff of the department). */
router.post(
  '/:id/updates',
  upload.array('photos', 5),
  asyncHandler(async (req, res) => {
    const project = await loadInScope(req);
    const progress = Number(req.body.progress);
    if (Number.isNaN(progress) || progress < 0 || progress > 100) throw new HttpError(400, 'Progress must be between 0 and 100.');
    if (!req.body.note) throw new HttpError(400, 'Describe the work done in this update.');

    const spent = req.body.spent !== undefined && req.body.spent !== '' ? Number(req.body.spent) : undefined;
    project.updates.push({ progress, spent, note: req.body.note, photos: (req.files || []).map(fileMeta), by: req.user._id });
    project.progress = progress;
    if (spent !== undefined && !Number.isNaN(spent)) project.budget.spent = spent;
    await project.save();
    await logActivity(req, 'progress_update', 'Project', project._id, `${project.code} → ${progress}%`);
    res.status(201).json(await detail(req));
  })
);

/** Inspection report; optionally raises a follow-up action for the corrective step. */
router.post(
  '/:id/inspections',
  upload.array('report', 5),
  asyncHandler(async (req, res) => {
    const project = await loadInScope(req);
    const { findings, correctiveAction, rating, date, createAction, actionDueDate, actionAssignee } = req.body;
    if (!findings) throw new HttpError(400, 'Record the inspection findings.');

    const inspection = {
      findings,
      correctiveAction,
      rating: rating || 'satisfactory',
      date: date || new Date(),
      report: (req.files || []).map(fileMeta),
      inspector: req.user._id,
    };

    if (createAction === 'true' && correctiveAction) {
      const assignee = actionAssignee || (project.officer && project.officer._id);
      if (!assignee) throw new HttpError(400, 'Choose who should carry out the corrective action.');
      const action = await Action.create({
        title: `Corrective action: ${project.title}`,
        description: correctiveAction,
        priority: rating === 'unsatisfactory' ? 'high' : 'medium',
        department: project.department._id,
        assignedTo: assignee,
        assignedBy: req.user._id,
        dueDate: actionDueDate || new Date(Date.now() + 14 * 86400000),
        linked: { kind: 'Project', id: project._id, label: `${project.code} ${project.title}` },
      });
      inspection.action = action._id;
    }

    project.inspections.push(inspection);
    await project.save();
    await logActivity(req, 'inspection', 'Project', project._id, `${project.code}: ${inspection.rating}`);
    res.status(201).json(await detail(req));
  })
);

router.delete(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) throw new HttpError(404, 'Project not found.');
    await logActivity(req, 'delete', 'Project', project._id, `${project.code} ${project.title}`);
    res.json({ message: 'Project deleted.' });
  })
);

module.exports = router;
