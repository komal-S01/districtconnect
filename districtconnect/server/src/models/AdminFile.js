const mongoose = require('mongoose');
const attachment = require('./attachment');

const STATUSES = ['received', 'in_process', 'forwarded', 'pending', 'resolved', 'closed'];
const OPEN_STATUSES = ['received', 'in_process', 'forwarded', 'pending'];

const movementSchema = new mongoose.Schema({
  action: { type: String, enum: ['created', 'forwarded', 'returned', 'remark', 'status', 'attachment'], required: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  toDepartment: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  status: String,
  remark: String,
  at: { type: Date, default: Date.now },
});

const fileSchema = new mongoose.Schema(
  {
    fileNo: { type: String, unique: true },
    subject: { type: String, required: true, trim: true },
    description: String,
    category: { type: String, default: 'General' },
    source: String, // e.g. "State Govt. letter", "MLA representation"
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    currentOfficer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: STATUSES, default: 'received' },
    receivedOn: { type: Date, default: Date.now },
    dueDate: Date,
    closedAt: Date,
    attachments: [attachment],
    movements: [movementSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

fileSchema.index({ department: 1, status: 1 });
fileSchema.index({ currentOfficer: 1, status: 1 });

module.exports = mongoose.model('AdminFile', fileSchema);
module.exports.STATUSES = STATUSES;
module.exports.OPEN_STATUSES = OPEN_STATUSES;
