const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const deptId = (user) => (user.department && user.department._id) || user.department || null;

/** Mongo filter limiting records to the user's department (admins see everything). */
const deptScope = (req) => (req.user.role === 'admin' ? {} : { department: deptId(req.user) });

const sameDept = (req, department) =>
  req.user.role === 'admin' || String((department && department._id) || department) === String(deptId(req.user));

const pick = (obj = {}, keys) =>
  keys.reduce((acc, k) => {
    if (obj[k] !== undefined && obj[k] !== '') acc[k] = obj[k];
    return acc;
  }, {});

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const fileMeta = (f) => ({ name: f.filename, originalName: f.originalname, mimeType: f.mimetype, size: f.size });

module.exports = { asyncHandler, HttpError, deptScope, deptId, sameDept, pick, escapeRegex, fileMeta };
