const mongoose = require('mongoose');

const Counter =
  mongoose.models.Counter ||
  mongoose.model('Counter', new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }));

/** Returns the next number in a named sequence, e.g. nextSeq('file-2026') -> 14 */
async function nextSeq(name) {
  const doc = await Counter.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return doc.seq;
}

const pad = (n, len = 4) => String(n).padStart(len, '0');

module.exports = { nextSeq, pad, Counter };
