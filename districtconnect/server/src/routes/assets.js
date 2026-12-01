const router = require('express').Router();
const Asset = require('../models/Asset');
const Department = require('../models/Department');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { asyncHandler, HttpError, deptScope, deptId, sameDept, pick, escapeRegex, fileMeta } = require('../utils/helpers');
const { nextSeq, pad } = require('../utils/counter');
const { logActivity } = require('../utils/activity');

router.use(protect);

const EDITABLE = ['name', 'category', 'location', 'condition', 'acquiredOn', 'value', 'responsibleOfficer', 'inspectionIntervalDays', 'nextInspectionDue', 'notes'];

const populate = (q) =>
  q
    .populate('department', 'name code')
    .populate('responsibleOfficer', 'name designation')
    .populate('inspections.by', 'name')
    .populate('maintenance.by', 'name');

async function loadAsset(req) {
  const asset = await populate(Asset.findById(req.params.id));
  if (!asset) throw new HttpError(404, 'Asset not found.');
  if (!sameDept(req, asset.department)) throw new HttpError(403, 'This asset belongs to another department.');
  return asset;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { ...deptScope(req) };
    const { category, condition, q, dueInspection, department } = req.query;
    if (category) filter.category = category;
    if (condition) filter.condition = condition;
    if (department && req.user.role === 'admin') filter.department = department;
    if (dueInspection === 'true') filter.nextInspectionDue = { $lte: new Date(Date.now() + 7 * 86400000) };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { assetCode: rx }, { 'location.address': rx }, { 'location.block': rx }];
    }
    const assets = await Asset.find(filter)
      .select('-inspections -maintenance')
      .populate('department', 'name code')
      .populate('responsibleOfficer', 'name')
      .sort('name')
      .limit(500);
    res.json(assets);
  })
);

router.post(
  '/',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, EDITABLE);
    data.department = req.user.role === 'admin' ? req.body.department : deptId(req.user);
    const dept = await Department.findById(data.department);
    if (!dept) throw new HttpError(400, 'Choose a valid department.');
    data.assetCode = `AST/${dept.code}/${pad(await nextSeq(`asset-${dept.code}`))}`;
    if (!data.nextInspectionDue) data.nextInspectionDue = new Date(Date.now() + (data.inspectionIntervalDays || 90) * 86400000);
    const asset = await Asset.create(data);
    await logActivity(req, 'create', 'Asset', asset._id, `${asset.assetCode} ${asset.name}`);
    res.status(201).json(asset);
  })
);

router.get('/:id', asyncHandler(async (req, res) => res.json(await loadAsset(req))));

router.put(
  '/:id',
  authorize('admin', 'officer'),
  asyncHandler(async (req, res) => {
    const asset = await loadAsset(req);
    Object.assign(asset, pick(req.body, EDITABLE));
    await asset.save();
    await logActivity(req, 'update', 'Asset', asset._id, asset.assetCode);
    res.json(await loadAsset(req));
  })
);

router.post(
  '/:id/inspections',
  upload.array('photos', 5),
  asyncHandler(async (req, res) => {
    const asset = await loadAsset(req);
    const { condition, notes, date } = req.body;
    if (!condition) throw new HttpError(400, 'Record the condition found during inspection.');
    const when = date ? new Date(date) : new Date();
    asset.inspections.push({ condition, notes, date: when, photos: (req.files || []).map(fileMeta), by: req.user._id });
    asset.condition = condition;
    asset.nextInspectionDue = new Date(when.getTime() + (asset.inspectionIntervalDays || 90) * 86400000);
    await asset.save();
    await logActivity(req, 'inspection', 'Asset', asset._id, `${asset.assetCode}: ${condition}`);
    res.status(201).json(await loadAsset(req));
  })
);

router.post(
  '/:id/maintenance',
  asyncHandler(async (req, res) => {
    const asset = await loadAsset(req);
    const { description, cost, vendor, date } = req.body;
    if (!description) throw new HttpError(400, 'Describe the maintenance carried out.');
    asset.maintenance.push({ description, cost: Number(cost) || 0, vendor, date: date || new Date(), by: req.user._id });
    await asset.save();
    await logActivity(req, 'maintenance', 'Asset', asset._id, asset.assetCode);
    res.status(201).json(await loadAsset(req));
  })
);

router.delete(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const asset = await Asset.findByIdAndDelete(req.params.id);
    if (!asset) throw new HttpError(404, 'Asset not found.');
    await logActivity(req, 'delete', 'Asset', asset._id, asset.assetCode);
    res.json({ message: 'Asset deleted.' });
  })
);

module.exports = router;
