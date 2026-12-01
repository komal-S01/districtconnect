const mongoose = require('mongoose');
const attachment = require('./attachment');

const CONDITIONS = ['good', 'fair', 'poor', 'unusable'];

const assetSchema = new mongoose.Schema(
  {
    assetCode: { type: String, unique: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Building' }, // Building, Vehicle, Equipment, Water supply, IT...
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    location: { block: String, address: String },
    condition: { type: String, enum: CONDITIONS, default: 'good' },
    acquiredOn: Date,
    value: { type: Number, default: 0 },
    responsibleOfficer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inspectionIntervalDays: { type: Number, default: 90 },
    nextInspectionDue: Date,
    notes: String,
    inspections: [
      {
        date: { type: Date, default: Date.now },
        condition: { type: String, enum: CONDITIONS },
        notes: String,
        photos: [attachment],
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    maintenance: [
      {
        date: { type: Date, default: Date.now },
        description: { type: String, required: true },
        cost: { type: Number, default: 0 },
        vendor: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Asset', assetSchema);
module.exports.CONDITIONS = CONDITIONS;
