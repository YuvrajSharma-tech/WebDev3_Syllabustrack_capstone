const Subject = require('../models/Subject');
const Topic = require('../models/Topic');
const Progress = require('../models/Progress');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');
const { DAY_MS, parseDay, startOfToday, escapeRegex } = require('../utils/date');

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

// ---------------------------------------------------------------------------
// AGGREGATION: coverage + "behind schedule" numbers for many subjects at once.
//  - covered  : topic has an actual date (coveredOn)
//  - overdue  : planned date is before today and the topic is still not covered
//  - late     : covered, but the actual date is after the planned date
//  - dueByNow : topics that should be covered by today according to the plan
// A subject is flagged "behind schedule" when it has at least one overdue topic.
// ---------------------------------------------------------------------------
const getStatsFor = async (subjectIds, studentId = null) => {
  const today = startOfToday();

  const rows = await Topic.aggregate([
    { $match: { subject: { $in: subjectIds } } },
    { $addFields: { isCovered: { $gt: ['$coveredOn', null] } } },
    {
      $addFields: {
        isOverdue: { $and: [{ $not: ['$isCovered'] }, { $lt: ['$plannedDate', today] }] },
        isLate: { $and: ['$isCovered', { $gt: ['$coveredOn', '$plannedDate'] }] },
        isDue: { $lte: ['$plannedDate', today] },
      },
    },
    {
      $addFields: {
        overdueDays: {
          $cond: ['$isOverdue', { $floor: { $divide: [{ $subtract: [today, '$plannedDate'] }, DAY_MS] } }, 0],
        },
      },
    },
    {
      $group: {
        _id: '$subject',
        total: { $sum: 1 },
        covered: { $sum: { $cond: ['$isCovered', 1, 0] } },
        overdue: { $sum: { $cond: ['$isOverdue', 1, 0] } },
        late: { $sum: { $cond: ['$isLate', 1, 0] } },
        dueByNow: { $sum: { $cond: ['$isDue', 1, 0] } },
        maxOverdueDays: { $max: '$overdueDays' },
        nextDue: { $min: { $cond: ['$isCovered', null, '$plannedDate'] } },
      },
    },
  ]);
  const coverage = new Map(rows.map((r) => [String(r._id), r]));

  // Student-only: how many covered topics has this student ticked as revised?
  const revision = new Map();
  if (studentId) {
    const revRows = await Progress.aggregate([
      { $match: { student: studentId, subject: { $in: subjectIds }, revised: true } },
      { $group: { _id: '$subject', revised: { $sum: 1 } } },
    ]);
    revRows.forEach((r) => revision.set(String(r._id), r.revised));
  }

  return (subjectId) => {
    const r = coverage.get(String(subjectId)) || {
      total: 0, covered: 0, overdue: 0, late: 0, dueByNow: 0, maxOverdueDays: 0, nextDue: null,
    };
    const stats = {
      totalTopics: r.total,
      coveredTopics: r.covered,
      coveragePercent: pct(r.covered, r.total),
      expectedPercent: pct(r.dueByNow, r.total), // where the plan says we should be today
      overdueTopics: r.overdue,
      lateTopics: r.late,
      maxOverdueDays: r.maxOverdueDays || 0,
      nextDue: r.nextDue,
      behind: r.overdue > 0,
    };
    if (studentId) {
      const revised = revision.get(String(subjectId)) || 0;
      stats.revisedTopics = revised;
      stats.revisionPercent = pct(revised, r.covered);
    }
    return stats;
  };
};

// Status of a single topic, from comparing planned and actual dates.
const topicStatus = (topic, today) => {
  if (topic.coveredOn) {
    const delay = Math.round((new Date(topic.coveredOn) - new Date(topic.plannedDate)) / DAY_MS);
    return delay > 0 ? { status: 'late', delayDays: delay } : { status: 'covered', delayDays: 0 };
  }
  if (new Date(topic.plannedDate) < today) {
    return { status: 'overdue', delayDays: Math.floor((today - new Date(topic.plannedDate)) / DAY_MS) };
  }
  return { status: 'upcoming', delayDays: 0 };
};

// A teacher may only touch subjects assigned to them (HOD may touch all).
const assertCanManage = (user, subject) => {
  if (user.role === ROLES.TEACHER && String(subject.teacher) !== String(user._id)) {
    throw new AppError('This subject is not assigned to you', 403);
  }
};

const checkTeacher = async (teacherId) => {
  if (!teacherId) return null;
  const teacher = await User.findOne({ _id: teacherId, role: ROLES.TEACHER });
  if (!teacher) throw new AppError('Selected teacher does not exist', 400);
  return teacher._id;
};

// GET /api/subjects?q=&semester=&department=&status=behind
exports.listSubjects = asyncHandler(async (req, res) => {
  const { q, semester, department, status } = req.query;
  const filter = {};
  if (req.user.role === ROLES.TEACHER) filter.teacher = req.user._id;
  if (semester) filter.semester = Number(semester);
  if (department) filter.department = new RegExp(`^${escapeRegex(department)}$`, 'i');
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { code: rx }];
  }

  const subjects = await Subject.find(filter).populate('teacher', 'name email').sort('code').select('-__v').lean();
  const statsFor = await getStatsFor(
    subjects.map((s) => s._id),
    req.user.role === ROLES.STUDENT ? req.user._id : null
  );

  let data = subjects.map((s) => ({
    ...s,
    unitCount: s.units.length,
    units: undefined,
    stats: statsFor(s._id),
  }));
  if (status === 'behind') data = data.filter((s) => s.stats.behind);

  res.json({ success: true, count: data.length, subjects: data });
});

// GET /api/subjects/:id  - subject with units and their topics (+ status of every topic)
exports.getSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id).populate('teacher', 'name email').select('-__v').lean();
  if (!subject) throw new AppError('Subject not found', 404);
  if (req.user.role === ROLES.TEACHER) assertCanManage(req.user, { teacher: subject.teacher && subject.teacher._id });

  const isStudent = req.user.role === ROLES.STUDENT;
  const [topics, progress, statsFor] = await Promise.all([
    Topic.find({ subject: subject._id }).sort('plannedDate title').select('-__v').lean(),
    isStudent ? Progress.find({ student: req.user._id, subject: subject._id, revised: true }).select('topic').lean() : [],
    getStatsFor([subject._id], isStudent ? req.user._id : null),
  ]);

  const revisedSet = new Set(progress.map((p) => String(p.topic)));
  const today = startOfToday();
  const decorated = topics.map((t) => ({
    ...t,
    ...topicStatus(t, today),
    ...(isStudent && { revised: revisedSet.has(String(t._id)) }),
  }));

  const units = [...subject.units]
    .sort((a, b) => a.order - b.order)
    .map((u) => ({ ...u, topics: decorated.filter((t) => String(t.unit) === String(u._id)) }));

  res.json({
    success: true,
    subject: { ...subject, units: undefined },
    units,
    stats: statsFor(subject._id),
  });
});

// POST /api/subjects  (HOD) - creates subject + units + topics with planned dates in one go
exports.createSubject = asyncHandler(async (req, res) => {
  const { code, name, department, semester, teacher, units } = req.body;
  if (!Array.isArray(units) || units.length === 0) throw new AppError('Add at least one unit', 400);

  // Validate topic dates up-front so we do not create half a subject.
  const topicPlans = [];
  units.forEach((unit, unitIndex) => {
    (unit.topics || []).forEach((t) => {
      const plannedDate = parseDay(t.plannedDate);
      if (!t.title || !plannedDate) {
        throw new AppError(`Topic "${t.title || '(untitled)'}" needs a title and a valid planned date (YYYY-MM-DD)`, 400);
      }
      topicPlans.push({ unitIndex, title: t.title, plannedDate });
    });
  });

  const teacherId = await checkTeacher(teacher);

  const subject = await Subject.create({
    code,
    name,
    department,
    semester,
    teacher: teacherId,
    createdBy: req.user._id,
    units: units.map((u, i) => ({ title: u.title, order: i })),
  });

  try {
    if (topicPlans.length) {
      await Topic.insertMany(
        topicPlans.map((t) => ({
          subject: subject._id,
          unit: subject.units[t.unitIndex]._id,
          title: t.title,
          plannedDate: t.plannedDate,
        }))
      );
    }
  } catch (err) {
    await Subject.findByIdAndDelete(subject._id); // roll back so we never keep a half-built subject
    throw err;
  }

  res.status(201).json({ success: true, subject });
});

// PUT /api/subjects/:id  (HOD) - edit subject details (units/topics have their own routes)
exports.updateSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404);

  ['code', 'name', 'department', 'semester'].forEach((f) => {
    if (req.body[f] !== undefined) subject[f] = req.body[f];
  });
  if (req.body.teacher !== undefined) subject.teacher = await checkTeacher(req.body.teacher || null);

  await subject.save();
  res.json({ success: true, subject });
});

// DELETE /api/subjects/:id  (HOD) - also removes its topics and students' progress
exports.deleteSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404);

  await Promise.all([Topic.deleteMany({ subject: subject._id }), Progress.deleteMany({ subject: subject._id })]);
  await subject.deleteOne();
  res.json({ success: true, message: 'Subject deleted' });
});

// POST /api/subjects/:id/units  (HOD)
exports.addUnit = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404);

  subject.units.push({ title: req.body.title, order: subject.units.length });
  await subject.save();
  res.status(201).json({ success: true, unit: subject.units[subject.units.length - 1] });
});

// PUT /api/subjects/:id/units/:unitId  (HOD) - rename
exports.renameUnit = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404);
  const unit = subject.units.id(req.params.unitId);
  if (!unit) throw new AppError('Unit not found', 404);

  unit.title = req.body.title;
  await subject.save();
  res.json({ success: true, unit });
});

// DELETE /api/subjects/:id/units/:unitId  (HOD) - removes the unit's topics too
exports.deleteUnit = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404);
  const unit = subject.units.id(req.params.unitId);
  if (!unit) throw new AppError('Unit not found', 404);

  const topics = await Topic.find({ subject: subject._id, unit: unit._id }).select('_id');
  unit.deleteOne();
  await subject.save(); // fails with 400 if this was the last unit
  const ids = topics.map((t) => t._id);
  await Promise.all([Topic.deleteMany({ _id: { $in: ids } }), Progress.deleteMany({ topic: { $in: ids } })]);
  res.json({ success: true, message: 'Unit deleted' });
});

module.exports.assertCanManage = assertCanManage;
module.exports.topicStatus = topicStatus;
