/**
 * Loads SAMPLE data for demonstration. All names, numbers and records are fictional.
 * Usage: npm run seed   (this ERASES existing data in the configured database)
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Department = require('./models/Department');
const Project = require('./models/Project');
const AdminFile = require('./models/AdminFile');
const Asset = require('./models/Asset');
const Action = require('./models/Action');
const Feedback = require('./models/Feedback');
const ActivityLog = require('./models/ActivityLog');
const { Counter, nextSeq, pad } = require('./utils/counter');

const DAY = 86400000;
const d = (days) => new Date(Date.now() + days * DAY);
const YEAR = new Date().getFullYear();

async function seedDatabase() {
  await Promise.all(
    [User, Department, Project, AdminFile, Asset, Action, Feedback, ActivityLog, Counter].map((m) => m.deleteMany({}))
  );

  // ---------- Departments ----------
  const deptData = [
    ['Rural Works Department', 'RWD', 'Executive Engineer, RWD'],
    ['Public Health Engineering Department', 'PHED', 'Executive Engineer, PHED'],
    ['Building Construction Department', 'BCD', 'Executive Engineer, BCD'],
    ['Education Department', 'EDU', 'District Education Officer'],
    ['Health Department', 'HLTH', 'Civil Surgeon'],
    ['Rural Development Department', 'RDD', 'DDC'],
    ['Revenue and Land Reforms', 'REV', 'Additional Collector'],
  ];
  const depts = {};
  for (const [name, code, head] of deptData) depts[code] = await Department.create({ name, code, head });

  // ---------- Users ----------
  const mk = (name, email, password, role, dept, designation, phone) =>
    User.create({ name, email, password, role, department: dept && depts[dept]._id, designation, phone });

  const admin = await mk('District Admin', 'admin@districtconnect.local', 'Admin@123', 'admin', null, 'District Magistrate Office');
  const u = {
    rwd: await mk('Ravi Ranjan', 'officer.rwd@districtconnect.local', 'Officer@123', 'officer', 'RWD', 'Executive Engineer'),
    phed: await mk('Sunita Kumari', 'officer.phed@districtconnect.local', 'Officer@123', 'officer', 'PHED', 'Executive Engineer'),
    bcd: await mk('Amit Kumar Singh', 'officer.bcd@districtconnect.local', 'Officer@123', 'officer', 'BCD', 'Executive Engineer'),
    edu: await mk('Neha Bharti', 'officer.edu@districtconnect.local', 'Officer@123', 'officer', 'EDU', 'District Education Officer'),
    hlth: await mk('Dr. Prakash Jha', 'officer.health@districtconnect.local', 'Officer@123', 'officer', 'HLTH', 'Civil Surgeon'),
    rdd: await mk('Manoj Paswan', 'officer.rdd@districtconnect.local', 'Officer@123', 'officer', 'RDD', 'Deputy Development Commissioner'),
    rev: await mk('Kavita Sinha', 'officer.rev@districtconnect.local', 'Officer@123', 'officer', 'REV', 'Additional Collector'),
    fRwd: await mk('Sanjay Yadav', 'field.rwd@districtconnect.local', 'Field@123', 'field', 'RWD', 'Junior Engineer'),
    fPhed: await mk('Pooja Kumari', 'field.phed@districtconnect.local', 'Field@123', 'field', 'PHED', 'Junior Engineer'),
    fRdd: await mk('Rakesh Mandal', 'field.rdd@districtconnect.local', 'Field@123', 'field', 'RDD', 'Panchayat Technical Assistant'),
  };

  // ---------- Projects ----------
  const projectCode = async (dept) => `${dept}/${YEAR}/${pad(await nextSeq(`project-${dept}-${YEAR}`), 3)}`;
  const projectDefs = [
    { t: 'Road from Gogri to Jamalpur (4.2 km)', dept: 'RWD', type: 'work', scheme: 'Mukhyamantri Gramin Sampark Yojana', block: 'Gogri', village: 'Jamalpur', ap: 31500000, sp: 19800000, s: -240, e: -20, p: 68, off: 'rwd' },
    { t: 'Bridge over Budhi Gandak at Alauli', dept: 'RWD', type: 'work', scheme: 'Mukhyamantri Setu Nirman Yojana', block: 'Alauli', village: 'Alauli', ap: 82000000, sp: 30500000, s: -300, e: 120, p: 41, off: 'rwd' },
    { t: 'Rural road repair, Beldaur cluster', dept: 'RWD', type: 'work', scheme: 'Grameen Tola Sampark Nischay Yojana', block: 'Beldaur', village: 'Pipra', ap: 9600000, sp: 9450000, s: -200, e: -30, p: 100, off: 'rwd' },
    { t: 'Piped water supply, Parbatta ward 6–9', dept: 'PHED', type: 'work', scheme: 'Har Ghar Nal Ka Jal', block: 'Parbatta', village: 'Teghra', ap: 14800000, sp: 7100000, s: -180, e: -12, p: 54, off: 'phed' },
    { t: 'Overhead tank and pipeline, Chautham', dept: 'PHED', type: 'work', scheme: 'Jal Jeevan Mission', block: 'Chautham', village: 'Chautham', ap: 22400000, sp: 6200000, s: -90, e: 150, p: 28, off: 'phed' },
    { t: 'Primary Health Centre building, Mansi', dept: 'BCD', type: 'work', scheme: 'State Health Infrastructure', block: 'Mansi', village: 'Mansi', ap: 45000000, sp: 33800000, s: -365, e: 45, p: 76, off: 'bcd' },
    { t: 'Additional classrooms, Govt. Middle School Khagaria', dept: 'EDU', type: 'work', scheme: 'Samagra Shiksha', block: 'Khagaria', village: 'Khagaria town', ap: 6800000, sp: 2100000, s: -60, e: -5, p: 35, off: 'edu' },
    { t: 'PM Awas Yojana – Gramin, FY instalments', dept: 'RDD', type: 'programme', scheme: 'PMAY-G', block: 'All blocks', village: '', ap: 120000000, sp: 87000000, s: -280, e: 85, p: 72, off: 'rdd' },
    { t: 'Pond renovation, Jal-Jeevan-Hariyali (12 ponds)', dept: 'RDD', type: 'work', scheme: 'Jal-Jeevan-Hariyali Abhiyan', block: 'Khagaria', village: 'Rasaunk', ap: 7200000, sp: 1900000, s: -150, e: -40, p: 30, off: 'rdd' },
    { t: 'Immunisation outreach – Mission Indradhanush', dept: 'HLTH', type: 'programme', scheme: 'Mission Indradhanush', block: 'All blocks', village: '', ap: 3500000, sp: 2600000, s: -120, e: 60, p: 64, off: 'hlth' },
    { t: 'Land records digitisation, Gogri circle', dept: 'REV', type: 'programme', scheme: 'Digital India Land Records Modernisation', block: 'Gogri', village: '', ap: 4200000, sp: 1200000, s: -45, e: 200, p: 22, off: 'rev' },
    { t: 'Anganwadi centre buildings (5 units)', dept: 'BCD', type: 'work', scheme: 'ICDS Infrastructure', block: 'Beldaur', village: 'Bobil', ap: 5500000, sp: 0, s: 10, e: 210, p: 0, off: 'bcd' },
  ];
  const projects = [];
  for (const p of projectDefs) {
    const doc = new Project({
      code: await projectCode(p.dept),
      title: p.t,
      type: p.type,
      scheme: p.scheme,
      department: depts[p.dept]._id,
      officer: u[p.off]._id,
      location: { block: p.block, village: p.village },
      budget: { approved: p.ap, spent: p.sp },
      startDate: d(p.s),
      endDate: d(p.e),
      progress: p.p,
      status: p.p > 0 ? 'ongoing' : 'not_started',
      createdBy: admin._id,
      isPublic: p.type === 'work',
      updates:
        p.p > 0
          ? [
              { progress: Math.max(5, p.p - 20), note: 'Earthwork and site preparation completed.', by: u[p.off]._id, at: d(p.s + 40) },
              { progress: p.p, note: 'Work progressing as per revised schedule.', by: u[p.off]._id, at: d(-7) },
            ]
          : [],
    });
    await doc.save();
    projects.push(doc);
  }

  // Inspection on the delayed road project
  projects[0].inspections.push({
    date: d(-15),
    findings: 'Bituminous layer incomplete on 600 m stretch near Jamalpur; drainage on the eastern side blocked.',
    correctiveAction: 'Contractor to complete the bituminous layer and clear the drain before the next inspection.',
    rating: 'needs_improvement',
    inspector: u.fRwd._id,
  });
  await projects[0].save();

  // ---------- Administrative files ----------
  const fileNo = async (dept) => `KHG/${dept}/${YEAR}/${pad(await nextSeq(`file-${YEAR}`))}`;
  const fileDefs = [
    { s: 'Revised estimate for Gogri–Jamalpur road', dept: 'RWD', cat: 'Estimate approval', src: 'Executive Engineer, RWD', pr: 'high', due: -6, holder: 'rwd', status: 'pending', hist: [['rdd', 'Forwarded for technical vetting.'], ['rwd', 'Returned with vetting notes; revised estimate attached.']] },
    { s: 'Land acquisition for Alauli bridge approach', dept: 'REV', cat: 'Land acquisition', src: 'Executive Engineer, RWD', pr: 'urgent', due: -10, holder: 'rev', status: 'in_process', hist: [['rev', 'Forwarded to Circle Officer report for ownership verification.']] },
    { s: 'Release of second instalment – PMAY-G beneficiaries', dept: 'RDD', cat: 'Fund release', src: 'State Rural Development Dept.', pr: 'high', due: 4, holder: 'rdd', status: 'received', hist: [] },
    { s: 'Complaint regarding irregular water supply, Teghra', dept: 'PHED', cat: 'Grievance', src: 'Lok Shikayat Nivaran', pr: 'medium', due: -2, holder: 'phed', status: 'forwarded', hist: [['phed', 'Forwarded to EE, PHED for field report.']] },
    { s: 'Teacher deployment for new classrooms', dept: 'EDU', cat: 'Establishment', src: 'District Education Office', pr: 'low', due: 20, holder: 'edu', status: 'in_process', hist: [] },
    { s: 'Utilisation certificate – Mission Indradhanush', dept: 'HLTH', cat: 'Accounts', src: 'State Health Society', pr: 'medium', due: 9, holder: 'hlth', status: 'received', hist: [] },
    { s: 'Approval of PHC equipment procurement', dept: 'HLTH', cat: 'Procurement', src: 'Civil Surgeon', pr: 'high', due: -25, holder: 'hlth', status: 'resolved', hist: [['hlth', 'Approved subject to GeM procurement.']] },
    { s: 'Encroachment on government land, Mansi bazaar', dept: 'REV', cat: 'Land dispute', src: 'Circle Officer, Mansi', pr: 'medium', due: 12, holder: 'rev', status: 'received', hist: [] },
  ];
  for (const f of fileDefs) {
    const holder = u[f.holder];
    const movements = [{ action: 'created', from: admin._id, to: holder._id, toDepartment: depts[f.dept]._id, remark: 'File opened', at: d(-30) }];
    f.hist.forEach(([who, remark], i) =>
      movements.push({ action: i % 2 ? 'returned' : 'forwarded', from: admin._id, to: u[who]._id, toDepartment: u[who].department, remark, at: d(-20 + i * 6) })
    );
    if (f.status === 'resolved') movements.push({ action: 'status', from: holder._id, status: 'resolved', remark: 'Decision recorded; file closed.', at: d(-3) });
    await AdminFile.create({
      fileNo: await fileNo(f.dept),
      subject: f.s,
      category: f.cat,
      source: f.src,
      priority: f.pr,
      department: depts[f.dept]._id,
      currentOfficer: holder._id,
      status: f.status,
      receivedOn: d(-30),
      dueDate: d(f.due),
      closedAt: f.status === 'resolved' ? d(-3) : undefined,
      movements,
      createdBy: admin._id,
    });
  }

  // ---------- Actions ----------
  const actionDefs = [
    { t: 'Complete bituminous layer on Jamalpur stretch', dept: 'RWD', to: 'fRwd', by: 'rwd', pr: 'high', due: -5, st: 'in_progress', link: 0 },
    { t: 'Submit field report on Teghra water supply', dept: 'PHED', to: 'fPhed', by: 'phed', pr: 'medium', due: -3, st: 'open', link: 3 },
    { t: 'Geo-tag completed PMAY-G houses (block Gogri)', dept: 'RDD', to: 'fRdd', by: 'rdd', pr: 'medium', due: 5, st: 'open', link: 7 },
    { t: 'Resolve contractor dispute – Jal-Jeevan-Hariyali ponds', dept: 'RDD', to: 'rdd', by: 'admin', pr: 'critical', due: -14, st: 'open', link: 8 },
    { t: 'Obtain fire NOC for PHC Mansi', dept: 'BCD', to: 'bcd', by: 'admin', pr: 'high', due: 10, st: 'in_progress', link: 5 },
    { t: 'Furnish classroom completion timeline', dept: 'EDU', to: 'edu', by: 'admin', pr: 'medium', due: -1, st: 'open', link: 6 },
    { t: 'Verify land records for bridge approach', dept: 'REV', to: 'rev', by: 'admin', pr: 'high', due: 2, st: 'open', link: 1 },
    { t: 'Submit cold-chain equipment status', dept: 'HLTH', to: 'hlth', by: 'admin', pr: 'low', due: -20, st: 'resolved', link: 9 },
  ];
  for (const a of actionDefs) {
    const p = projects[a.link];
    await Action.create({
      title: a.t,
      priority: a.pr,
      status: a.st,
      department: depts[a.dept]._id,
      assignedTo: u[a.to]._id,
      assignedBy: a.by === 'admin' ? admin._id : u[a.by]._id,
      dueDate: d(a.due),
      linked: { kind: 'Project', id: p._id, label: `${p.code} ${p.title}` },
      resolution: a.st === 'resolved' ? { notes: 'Status report submitted with photographs.', at: d(-22), by: u[a.to]._id } : undefined,
    });
  }

  // ---------- Assets ----------
  const assetDefs = [
    ['Block office building, Gogri', 'Building', 'REV', 'Gogri', 'fair', 'rev', 5],
    ['Water treatment plant, Parbatta', 'Water supply', 'PHED', 'Parbatta', 'good', 'phed', 30],
    ['Road roller (10 t)', 'Equipment', 'RWD', 'Khagaria', 'poor', 'rwd', -12],
    ['Ambulance BR-34-G-1021', 'Vehicle', 'HLTH', 'Khagaria', 'good', 'hlth', 3],
    ['Government Middle School building, Alauli', 'Building', 'EDU', 'Alauli', 'poor', 'edu', -30],
    ['Diesel generator 62.5 kVA, Sadar Hospital', 'Equipment', 'HLTH', 'Khagaria', 'fair', 'hlth', 45],
    ['Hand pumps, Chautham (48 units)', 'Water supply', 'PHED', 'Chautham', 'fair', 'phed', -2],
    ['Panchayat Sarkar Bhawan, Beldaur', 'Building', 'RDD', 'Beldaur', 'good', 'rdd', 60],
  ];
  for (const [name, category, dept, block, condition, off, due] of assetDefs) {
    await Asset.create({
      assetCode: `AST/${dept}/${pad(await nextSeq(`asset-${dept}`))}`,
      name,
      category,
      department: depts[dept]._id,
      location: { block, address: `${block}, Khagaria` },
      condition,
      acquiredOn: d(-365 * 4),
      value: 500000 + Math.round(Math.random() * 40) * 100000,
      responsibleOfficer: u[off]._id,
      nextInspectionDue: d(due),
      inspections: [{ date: d(due - 90), condition, notes: 'Routine inspection.', by: u[off]._id }],
      maintenance: condition === 'poor' ? [{ date: d(-60), description: 'Temporary repair carried out.', cost: 45000, by: u[off]._id }] : [],
    });
  }

  // ---------- Public feedback ----------
  const fbDefs = [
    ['Ramesh Kumar', '9876543210', 0, 'Quality of work', 'Road surface near Jamalpur school has already developed potholes after the last rain.', 'submitted'],
    ['Anita Devi', '9123456780', 3, 'Service not available', 'Taps installed in ward 7 but water comes only two days a week for one hour.', 'acknowledged'],
    ['Mohd. Salim', '9988776655', 8, 'Work stopped', 'Pond renovation in Rasaunk has stopped for two months and machinery has been removed.', 'submitted'],
  ];
  for (const [name, phone, pi, category, description, status] of fbDefs) {
    const history = [{ status: 'submitted', note: 'Feedback submitted.', at: d(-4) }];
    if (status === 'acknowledged')
      history.push({ status, note: 'Your feedback has been received and is being reviewed.', at: d(-2), by: u.phed._id });
    await Feedback.create({
      ticketNo: `FB-${YEAR}-${pad(await nextSeq(`feedback-${YEAR}`), 5)}`,
      name,
      phone,
      project: projects[pi]._id,
      location: projects[pi].location.village,
      category,
      description,
      status,
      department: projects[pi].department,
      history,
    });
  }

  await Project.sweepDelayed();
  console.log('Sample data loaded. Sign in with admin@districtconnect.local / Admin@123');
}

module.exports = { seedDatabase };

if (require.main === module) {
  (async () => {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri || uri === 'memory') {
      console.log('MONGO_URI=memory seeds automatically when the server starts. Nothing to do.');
      process.exit(0);
    }
    await mongoose.connect(uri);
    await seedDatabase();
    await mongoose.disconnect();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
