// Integration tests: node --test tests/api.test.js
// Needs a running MongoDB. Uses MONGO_URI_TEST (default: local "syllabustrack_test" database, which is wiped).
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.TEACHER_INVITE_CODE = 'TEACH-TEST';
process.env.HOD_INVITE_CODE = 'HOD-TEST';
process.env.CLIENT_URL = 'http://localhost:5173';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const app = require('../app');
const { DAY_MS, startOfToday } = require('../utils/date');

let server;
let base;
const ctx = {};
const iso = (offsetDays) => new Date(startOfToday().getTime() + offsetDays * DAY_MS).toISOString().slice(0, 10);

const call = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

before(async () => {
  await connectDB(process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/syllabustrack_test');
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // build indexes
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      base = `http://127.0.0.1:${server.address().port}/api`;
      resolve();
    });
  });
});

after(async () => {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('health check works', async () => {
  const r = await call('GET', '/health');
  assert.equal(r.status, 200);
});

test('registration: validation, duplicate email and invite codes', async () => {
  let r = await call('POST', '/auth/register', { body: { name: 'Stu', email: 'stu@x.com', password: 'short' } });
  assert.equal(r.status, 400);

  r = await call('POST', '/auth/register', { body: { name: 'Stu Dent', email: 'stu@x.com', password: 'Password@123', semester: 3 } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'student');
  assert.ok(r.body.accessToken && r.body.refreshToken);
  ctx.student = r.body;

  r = await call('POST', '/auth/register', { body: { name: 'Stu Dent', email: 'stu@x.com', password: 'Password@123' } });
  assert.equal(r.status, 409);

  r = await call('POST', '/auth/register', { body: { name: 'Tea Cher', email: 't@x.com', password: 'Password@123', role: 'teacher' } });
  assert.equal(r.status, 403); // no invite code

  r = await call('POST', '/auth/register', { body: { name: 'Tea Cher', email: 't@x.com', password: 'Password@123', role: 'teacher', inviteCode: 'TEACH-TEST' } });
  assert.equal(r.status, 201);
  ctx.teacher = r.body;

  r = await call('POST', '/auth/register', { body: { name: 'Tea Other', email: 't2@x.com', password: 'Password@123', role: 'teacher', inviteCode: 'TEACH-TEST' } });
  ctx.teacher2 = r.body;

  r = await call('POST', '/auth/register', { body: { name: 'Head Dept', email: 'h@x.com', password: 'Password@123', role: 'hod', inviteCode: 'HOD-TEST' } });
  assert.equal(r.status, 201);
  ctx.hod = r.body;
});

test('login, /me and token errors', async () => {
  let r = await call('POST', '/auth/login', { body: { email: 'stu@x.com', password: 'wrong-password' } });
  assert.equal(r.status, 401);

  r = await call('POST', '/auth/login', { body: { email: 'stu@x.com', password: 'Password@123' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.password, undefined);

  r = await call('GET', '/auth/me');
  assert.equal(r.status, 401);
  r = await call('GET', '/auth/me', { token: 'garbage' });
  assert.equal(r.status, 401);
  r = await call('GET', '/auth/me', { token: ctx.student.accessToken });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.email, 'stu@x.com');
});

test('refresh token rotates and the old one stops working', async () => {
  let r = await call('POST', '/auth/refresh', { body: { refreshToken: ctx.student.refreshToken } });
  assert.equal(r.status, 200);
  const fresh = r.body.refreshToken;
  r = await call('POST', '/auth/refresh', { body: { refreshToken: ctx.student.refreshToken } });
  assert.equal(r.status, 401);
  r = await call('POST', '/auth/refresh', { body: { refreshToken: fresh } });
  assert.equal(r.status, 200);
  ctx.student.accessToken = r.body.accessToken;
  r = await call('POST', '/auth/logout', { body: { refreshToken: r.body.refreshToken } });
  assert.equal(r.status, 200);
});

test('RBAC: only the HOD can create subjects', async () => {
  const body = { code: 'x1', name: 'X', semester: 1, units: [{ title: 'U1', topics: [] }] };
  let r = await call('POST', '/subjects', { token: ctx.student.accessToken, body });
  assert.equal(r.status, 403);
  r = await call('POST', '/subjects', { token: ctx.teacher.accessToken, body });
  assert.equal(r.status, 403);
  r = await call('GET', '/subjects');
  assert.equal(r.status, 401);
  r = await call('GET', '/users/teachers', { token: ctx.student.accessToken });
  assert.equal(r.status, 403);
});

test('HOD creates a subject with units, topics and planned dates', async () => {
  let r = await call('GET', '/users/teachers', { token: ctx.hod.accessToken });
  assert.equal(r.status, 200);
  assert.equal(r.body.teachers.length, 2);

  r = await call('POST', '/subjects', { token: ctx.hod.accessToken, body: { code: 'bad', name: 'No units', semester: 3, units: [] } });
  assert.equal(r.status, 400);

  r = await call('POST', '/subjects', {
    token: ctx.hod.accessToken,
    body: {
      code: 'cs301', name: 'Algorithms', semester: 3, department: 'CSE', teacher: ctx.teacher.user.id,
      units: [
        { title: 'Unit 1', topics: [
          { title: 'Old topic A', plannedDate: iso(-20) },
          { title: 'Old topic B', plannedDate: iso(-10) },
        ] },
        { title: 'Unit 2', topics: [
          { title: 'Future topic', plannedDate: iso(15) },
          { title: 'Another future', plannedDate: iso(20) },
        ] },
      ],
    },
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.subject.code, 'CS301'); // uppercased

  r = await call('POST', '/subjects', { token: ctx.hod.accessToken, body: { code: 'CS301', name: 'Dup', semester: 3, units: [{ title: 'U' }] } });
  assert.equal(r.status, 409);

  r = await call('GET', '/subjects', { token: ctx.hod.accessToken });
  ctx.subjectId = r.body.subjects[0]._id;
  r = await call('GET', `/subjects/${ctx.subjectId}`, { token: ctx.hod.accessToken });
  assert.equal(r.body.units.length, 2);
  ctx.topics = r.body.units.flatMap((u) => u.topics);
  assert.equal(ctx.topics.length, 4);
});

test('behind schedule is flagged from planned vs actual dates (aggregation)', async () => {
  let r = await call('GET', '/subjects', { token: ctx.hod.accessToken });
  let stats = r.body.subjects[0].stats;
  assert.equal(stats.totalTopics, 4);
  assert.equal(stats.coveredTopics, 0);
  assert.equal(stats.overdueTopics, 2);
  assert.equal(stats.behind, true);
  assert.equal(stats.expectedPercent, 50);

  const [a, b] = ctx.topics.filter((t) => t.title.startsWith('Old'));
  ctx.oldA = a; ctx.oldB = b;
  r = await call('PATCH', `/topics/${a._id}/cover`, { token: ctx.teacher.accessToken, body: { coveredOn: iso(-18) } });
  assert.equal(r.status, 200);
  assert.equal(r.body.topic.status, 'late');
  r = await call('PATCH', `/topics/${b._id}/cover`, { token: ctx.teacher.accessToken, body: { coveredOn: iso(-12) } });
  assert.equal(r.body.topic.status, 'covered'); // early

  r = await call('GET', '/subjects', { token: ctx.hod.accessToken });
  stats = r.body.subjects[0].stats;
  assert.equal(stats.coveredTopics, 2);
  assert.equal(stats.coveragePercent, 50);
  assert.equal(stats.overdueTopics, 0);
  assert.equal(stats.behind, false);

  r = await call('GET', '/subjects?status=behind', { token: ctx.hod.accessToken });
  assert.equal(r.body.count, 0);
});

test('only the assigned teacher (or HOD) can mark topics covered; no future dates', async () => {
  const future = ctx.topics.find((t) => t.title === 'Future topic');
  let r = await call('PATCH', `/topics/${future._id}/cover`, { token: ctx.teacher2.accessToken });
  assert.equal(r.status, 403);
  r = await call('PATCH', `/topics/${future._id}/cover`, { token: ctx.student.accessToken });
  assert.equal(r.status, 403);
  r = await call('PATCH', `/topics/${future._id}/cover`, { token: ctx.teacher.accessToken, body: { coveredOn: iso(10) } });
  assert.equal(r.status, 400);
  r = await call('PATCH', `/topics/${future._id}/cover`, { token: ctx.teacher.accessToken, body: { coveredOn: 'not-a-date' } });
  assert.equal(r.status, 400);
  r = await call('GET', `/subjects/${ctx.subjectId}`, { token: ctx.teacher2.accessToken });
  assert.equal(r.status, 403);
  r = await call('GET', '/subjects', { token: ctx.teacher2.accessToken });
  assert.equal(r.body.count, 0); // teacher2 has no subjects
});

test('students tick covered topics as revised and see revision progress', async () => {
  const future = ctx.topics.find((t) => t.title === 'Future topic');
  let r = await call('PATCH', `/topics/${future._id}/revise`, { token: ctx.student.accessToken, body: { revised: true } });
  assert.equal(r.status, 400); // not covered yet
  r = await call('PATCH', `/topics/${ctx.oldA._id}/revise`, { token: ctx.teacher.accessToken, body: { revised: true } });
  assert.equal(r.status, 403);
  r = await call('PATCH', `/topics/${ctx.oldA._id}/revise`, { token: ctx.student.accessToken, body: { revised: 'yes' } });
  assert.equal(r.status, 400);

  r = await call('PATCH', `/topics/${ctx.oldA._id}/revise`, { token: ctx.student.accessToken, body: { revised: true } });
  assert.equal(r.status, 200);
  r = await call('PATCH', `/topics/${ctx.oldA._id}/revise`, { token: ctx.student.accessToken, body: { revised: true } }); // idempotent
  assert.equal(r.status, 200);

  r = await call('GET', '/subjects', { token: ctx.student.accessToken });
  assert.equal(r.body.subjects[0].stats.revisedTopics, 1);
  assert.equal(r.body.subjects[0].stats.revisionPercent, 50);

  r = await call('GET', `/subjects/${ctx.subjectId}`, { token: ctx.student.accessToken });
  const flat = r.body.units.flatMap((u) => u.topics);
  assert.equal(flat.find((t) => t._id === ctx.oldA._id).revised, true);
  assert.equal(flat.find((t) => t._id === ctx.oldB._id).revised, false);

  // un-covering removes the revision tick
  r = await call('PATCH', `/topics/${ctx.oldA._id}/uncover`, { token: ctx.teacher.accessToken });
  assert.equal(r.status, 200);
  r = await call('GET', '/subjects', { token: ctx.student.accessToken });
  assert.equal(r.body.subjects[0].stats.revisedTopics, 0);
  assert.equal(r.body.subjects[0].stats.behind, true); // old topic A is overdue again
});

test('HOD manages units and topics, deletes cascade', async () => {
  let r = await call('POST', `/subjects/${ctx.subjectId}/units`, { token: ctx.hod.accessToken, body: { title: 'Unit 3' } });
  assert.equal(r.status, 201);
  const unitId = r.body.unit._id;
  r = await call('POST', `/subjects/${ctx.subjectId}/topics`, { token: ctx.hod.accessToken, body: { unitId, title: 'New topic', plannedDate: iso(30) } });
  assert.equal(r.status, 201);
  const topicId = r.body.topic._id;
  r = await call('PUT', `/topics/${topicId}`, { token: ctx.hod.accessToken, body: { plannedDate: iso(31) } });
  assert.equal(r.status, 200);
  r = await call('PUT', `/subjects/${ctx.subjectId}/units/${unitId}`, { token: ctx.hod.accessToken, body: { title: 'Unit 3 renamed' } });
  assert.equal(r.body.unit.title, 'Unit 3 renamed');
  r = await call('DELETE', `/subjects/${ctx.subjectId}/units/${unitId}`, { token: ctx.hod.accessToken });
  assert.equal(r.status, 200);
  r = await call('PUT', `/topics/${topicId}`, { token: ctx.hod.accessToken, body: { title: 'x' } });
  assert.equal(r.status, 404); // topic went with its unit

  r = await call('DELETE', `/subjects/${ctx.subjectId}`, { token: ctx.hod.accessToken });
  assert.equal(r.status, 200);
  r = await call('GET', `/subjects/${ctx.subjectId}`, { token: ctx.hod.accessToken });
  assert.equal(r.status, 404);
});

test('error handler: bad ids and unknown routes', async () => {
  let r = await call('GET', '/subjects/not-an-id', { token: ctx.hod.accessToken });
  assert.equal(r.status, 400);
  r = await call('GET', '/nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.success, false);
});
