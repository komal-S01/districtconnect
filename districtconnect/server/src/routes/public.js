const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const Project = require('../models/Project');
const Feedback = require('../models/Feedback');
const { upload } = require('../middleware/upload');
const { asyncHandler, HttpError, fileMeta } = require('../utils/helpers');
const { nextSeq, pad } = require('../utils/counter');
const { logActivity } = require('../utils/activity');

const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many submissions from this connection. Try again in an hour.' },
});

/** Public works citizens can give feedback on (no internal fields exposed). */
router.get(
  '/projects',
  asyncHandler(async (req, res) => {
    const projects = await Project.find({ isPublic: true, type: 'work' })
      .select('code title location status department')
      .populate('department', 'name')
      .sort('title');
    res.json(projects);
  })
);

router.post(
  '/feedback',
  submitLimiter,
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const { name, phone, project, location, category, description } = req.body;
    if (!name || !name.trim()) throw new HttpError(400, 'Enter your name.');
    if (!/^[6-9]\d{9}$/.test(String(phone || '').trim())) throw new HttpError(400, 'Enter a valid 10-digit mobile number.');
    if (!description || description.trim().length < 15) throw new HttpError(400, 'Describe the issue in at least 15 characters.');
    if (!project && !location) throw new HttpError(400, 'Choose the public work or describe its location.');

    let department;
    if (project) {
      const p = await Project.findOne({ _id: project, isPublic: true });
      if (!p) throw new HttpError(400, 'The selected public work was not found.');
      department = p.department;
    }

    const year = new Date().getFullYear();
    const fb = await Feedback.create({
      ticketNo: `FB-${year}-${pad(await nextSeq(`feedback-${year}`), 5)}`,
      name: name.trim(),
      phone: String(phone).trim(),
      project: project || undefined,
      location,
      category,
      description: description.trim(),
      photo: req.file ? fileMeta(req.file) : undefined,
      department,
      history: [{ status: 'submitted', note: 'Feedback submitted.' }],
    });
    await logActivity(req, 'public_feedback', 'Feedback', fb._id, fb.ticketNo);
    res.status(201).json({ ticketNo: fb.ticketNo });
  })
);

/** Track a ticket. The mobile number must match, so tickets cannot be browsed by guessing. */
router.get(
  '/feedback/:ticketNo',
  asyncHandler(async (req, res) => {
    const fb = await Feedback.findOne({ ticketNo: req.params.ticketNo.trim().toUpperCase() }).populate('project', 'code title');
    if (!fb || fb.phone !== String(req.query.phone || '').trim())
      throw new HttpError(404, 'No ticket matches this number and mobile number.');
    res.json({
      ticketNo: fb.ticketNo,
      status: fb.status,
      category: fb.category,
      project: fb.project,
      location: fb.location,
      submittedAt: fb.createdAt,
      history: fb.history.map((h) => ({ status: h.status, note: h.note, at: h.at })),
    });
  })
);

module.exports = router;
