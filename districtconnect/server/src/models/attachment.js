const mongoose = require('mongoose');

/** Metadata for an uploaded file; the file itself lives in MongoDB GridFS (bucket "uploads"). */
module.exports = new mongoose.Schema(
  {
    name: String, // stored (random) file name
    originalName: String,
    mimeType: String,
    size: Number,
  },
  { _id: false }
);
