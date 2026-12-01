const crypto = require('crypto');
const mongoose = require('mongoose');
const multer = require('multer');

/**
 * Uploaded files are stored inside MongoDB (GridFS, bucket "uploads"), not on disk,
 * so they survive on serverless hosts like Vercel where the disk is temporary.
 */
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'uploads' });

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

// Vercel rejects request bodies above 4.5 MB, so keep each file under 4 MB.
const MAX_FILE_MB = Number(process.env.MAX_FILE_MB || 4);

const gridStorage = {
  _handleFile(req, file, cb) {
    // Random names: never trust the client's file name
    const filename = crypto.randomBytes(16).toString('hex') + ALLOWED[file.mimetype];
    const out = bucket().openUploadStream(filename, {
      contentType: file.mimetype,
      metadata: { originalName: file.originalname },
    });
    file.stream.pipe(out).on('error', cb).on('finish', () => cb(null, { filename, id: out.id, size: out.length }));
  },
  _removeFile(req, file, cb) {
    if (!file.id) return cb(null);
    bucket().delete(file.id).then(() => cb(null), cb);
  },
};

const upload = multer({
  storage: gridStorage,
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    const err = new Error('Only JPG, PNG, WEBP images and PDF documents can be uploaded.');
    err.status = 400;
    cb(err);
  },
});

module.exports = { upload, bucket, MAX_FILE_MB };
