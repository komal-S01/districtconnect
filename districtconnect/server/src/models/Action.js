const mongoose = require('mongoose');
const attachment = require('./attachment');

const actionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: String,
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    dueDate: { type: Date, required: true },
    linked: {
      kind: { type: String, enum: ['Project', 'AdminFile', 'Asset', 'Feedback'] },
      id: { type: mongoose.Schema.Types.ObjectId },
      label: String,
    },
    resolution: {
      notes: String,
      evidence: [attachment],
      at: Date,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    comments: [
      {
        text: { type: String, required: true },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

actionSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });
actionSchema.index({ department: 1, status: 1 });

module.exports = mongoose.model('Action', actionSchema);
