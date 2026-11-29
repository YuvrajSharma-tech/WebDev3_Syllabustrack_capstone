const Subject = require('../models/Subject');
const Topic = require('../models/Topic');
const Progress = require('../models/Progress');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { DAY_MS, parseDay, startOfToday } = require('../utils/date');
const { assertCanManage, topicStatus } = require('./subjectController');

const withStatus = (topic) => ({ ...topic.toObject(), ...topicStatus(topic, startOfToday()) });

const findTopic = async (id) => {
  const topic = await Topic.findById(id);
  if (!topic) throw new AppError('Topic not found', 404);
  return topic;
};

// POST /api/subjects/:id/topics  (HOD)
exports.addTopic = asyncHandler(async (req, res) => {
  const { unitId, title, plannedDate } = req.body;
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404);
  if (!subject.units.id(unitId)) throw new AppError('Unit not found in this subject', 400);

  const date = parseDay(plannedDate);
  if (!date) throw new AppError('Planned date must be a valid date (YYYY-MM-DD)', 400);

  const topic = await Topic.create({ subject: subject._id, unit: unitId, title, plannedDate: date });
  res.status(201).json({ success: true, topic: withStatus(topic) });
});

// PUT /api/topics/:id  (HOD) - change title and/or planned date
exports.updateTopic = asyncHandler(async (req, res) => {
  const topic = await findTopic(req.params.id);
  if (req.body.title !== undefined) topic.title = req.body.title;
  if (req.body.plannedDate !== undefined) {
    const date = parseDay(req.body.plannedDate);
    if (!date) throw new AppError('Planned date must be a valid date (YYYY-MM-DD)', 400);
    topic.plannedDate = date;
  }
  await topic.save();
  res.json({ success: true, topic: withStatus(topic) });
});

// DELETE /api/topics/:id  (HOD)
exports.deleteTopic = asyncHandler(async (req, res) => {
  const topic = await findTopic(req.params.id);
  await Promise.all([Progress.deleteMany({ topic: topic._id }), topic.deleteOne()]);
  res.json({ success: true, message: 'Topic deleted' });
});

// PATCH /api/topics/:id/cover  (teacher of the subject, or HOD) body: { coveredOn?: "YYYY-MM-DD" }
exports.coverTopic = asyncHandler(async (req, res) => {
  const topic = await findTopic(req.params.id);
  const subject = await Subject.findById(topic.subject);
  assertCanManage(req.user, subject);

  const date = req.body.coveredOn ? parseDay(req.body.coveredOn) : startOfToday();
  if (!date) throw new AppError('Covered date must be a valid date (YYYY-MM-DD)', 400);
  if (date.getTime() > startOfToday().getTime() + DAY_MS) {
    throw new AppError('Covered date cannot be in the future', 400);
  }

  topic.coveredOn = date;
  topic.coveredBy = req.user._id;
  await topic.save();
  res.json({ success: true, topic: withStatus(topic) });
});

// PATCH /api/topics/:id/uncover  (teacher of the subject, or HOD)
exports.uncoverTopic = asyncHandler(async (req, res) => {
  const topic = await findTopic(req.params.id);
  const subject = await Subject.findById(topic.subject);
  assertCanManage(req.user, subject);

  topic.coveredOn = null;
  topic.coveredBy = null;
  await topic.save();
  await Progress.deleteMany({ topic: topic._id }); // nothing to revise if it is no longer covered
  res.json({ success: true, topic: withStatus(topic) });
});

// PATCH /api/topics/:id/revise  (student) body: { revised: true | false }
exports.reviseTopic = asyncHandler(async (req, res) => {
  const { revised } = req.body;
  if (typeof revised !== 'boolean') throw new AppError('"revised" must be true or false', 400);

  const topic = await findTopic(req.params.id);
  if (!topic.coveredOn) throw new AppError('Only topics that are already covered can be marked as revised', 400);

  if (revised) {
    await Progress.findOneAndUpdate(
      { student: req.user._id, topic: topic._id },
      { $set: { subject: topic.subject, revised: true, revisedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } else {
    await Progress.deleteOne({ student: req.user._id, topic: topic._id });
  }
  res.json({ success: true, topicId: topic._id, revised });
});
