const mongoose = require('mongoose');
const attachment = require('./attachment');

const STATUSES = ['submitted', 'acknowledged', 'assigned', 'resolved', 'rejected'];

const feedbackSchema = new mongoose.Schema(
  {
    ticketNo: { type: String, unique: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    location: { type: String, trim: true },
    category: { type: String, default: 'Quality of work' },
    description: { type: String, required: true },
    photo: attachment,
    status: { type: String, enum: STATUSES, default: 'submitted' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: mongoose.Schema.Types.ObjectId, ref: 'Action' },
    history: [
      {
        status: String,
        note: String, // visible to the citizen when tracking
        at: { type: Date, default: Date.now },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Feedback', feedbackSchema);
module.exports.STATUSES = STATUSES;
