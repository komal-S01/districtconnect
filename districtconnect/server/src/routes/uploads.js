const path = require('path');
const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { bucket } = require('../middleware/upload');
const { asyncHandler } = require('../utils/helpers');

// Uploaded documents are only served to signed-in users (no public static folder).
router.get(
  '/:name',
  protect,
  asyncHandler(async (req, res) => {
    const name = path.basename(req.params.name);
    const [file] = await bucket().find({ filename: name }).limit(1).toArray();
    if (!file) return res.status(404).json({ message: 'File not found.' });
    res.setHeader('Content-Type', file.contentType || 'application/octet-stream');
    res.setHeader('Content-Length', file.length);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    bucket().openDownloadStream(file._id).on('error', () => res.end()).pipe(res);
  })
);

module.exports = router;
