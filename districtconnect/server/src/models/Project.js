const mongoose = require('mongoose');
const attachment = require('./attachment');

const STATUSES = ['not_started', 'ongoing', 'delayed', 'on_hold', 'completed'];

const updateSchema = new mongoose.Schema(
  {
    progress: { type: Number, min: 0, max: 100 },
    spent: Number,
    note: String,
    photos: [attachment],
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const inspectionSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  findings: { type: String, required: true },
  correctiveAction: String,
  rating: { type: String, enum: ['satisfactory', 'needs_improvement', 'unsatisfactory'], default: 'satisfactory' },
  report: [attachment],
  inspector: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  action: { type: mongoose.Schema.Types.ObjectId, ref: 'Action' },
});

const projectSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ['work', 'programme'], default: 'work' },
    scheme: { type: String, trim: true },
    description: String,
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    officer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    location: {
      block: String,
      village: String,
    },
    budget: {
      approved: { type: Number, default: 0 },
      spent: { type: Number, default: 0 },
    },
    startDate: Date,
    endDate: Date,
    progress: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: STATUSES, default: 'not_started' },
    isPublic: { type: Boolean, default: true }, // may appear in the public feedback form
    updates: [updateSchema],
    inspections: [inspectionSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

/** Keeps status consistent with progress and deadline. */
projectSchema.methods.refreshStatus = function () {
  const now = new Date();
  if (this.progress >= 100) this.status = 'completed';
  else if (this.status === 'completed') this.status = 'ongoing';

  const pastDeadline = this.endDate && this.endDate < now;
  if (['not_started', 'ongoing'].includes(this.status) && pastDeadline) this.status = 'delayed';
  if (this.status === 'delayed' && !pastDeadline) this.status = this.progress > 0 ? 'ongoing' : 'not_started';
  if (this.status === 'not_started' && this.progress > 0) this.status = 'ongoing';
};

projectSchema.pre('save', function () {
  this.refreshStatus();
});

projectSchema.index({ department: 1, status: 1 });
projectSchema.index({ title: 'text', code: 'text', scheme: 'text' });

/** Marks overdue, unfinished projects as delayed. Run on startup and hourly. */
projectSchema.statics.sweepDelayed = function () {
  return this.updateMany(
    { status: { $in: ['not_started', 'ongoing'] }, endDate: { $lt: new Date() }, progress: { $lt: 100 } },
    { $set: { status: 'delayed' } }
  );
};

module.exports = mongoose.model('Project', projectSchema);
module.exports.STATUSES = STATUSES;
