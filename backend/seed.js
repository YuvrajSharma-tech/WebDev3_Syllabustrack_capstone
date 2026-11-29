// Fills the database with demo data:  npm run seed
// WARNING: it clears the users, subjects, topics and progress collections first.
require('dotenv').config();
const connectDB = require('./config/db');
const User = require('./models/User');
const Subject = require('./models/Subject');
const Topic = require('./models/Topic');
const Progress = require('./models/Progress');
const { startOfToday, DAY_MS } = require('./utils/date');

const PASSWORD = 'Password@123';
const today = startOfToday();
const day = (offset) => new Date(today.getTime() + offset * DAY_MS);

// topic = [title, plannedDate (days from today), covered (null = not covered, n = covered n days after plan)]
const SUBJECTS = [
  {
    code: 'CS301', name: 'Design and Analysis of Algorithms', semester: 3, teacher: 'teacher1',
    units: [
      { title: 'Unit 1: Foundations', topics: [['Asymptotic notation', -45, 0], ['Recurrence relations', -40, 1], ['Master theorem', -36, 2]] },
      { title: 'Unit 2: Divide and conquer', topics: [['Merge sort', -30, 0], ['Quick sort analysis', -24, 5], ['Strassen multiplication', -18, null]] },
      { title: 'Unit 3: Greedy methods', topics: [['Activity selection', -8, null], ['Huffman coding', 6, null], ['Minimum spanning trees', 14, null]] },
    ],
  },
  {
    code: 'CS302', name: 'Database Management Systems', semester: 3, teacher: 'teacher2',
    units: [
      { title: 'Unit 1: Relational model', topics: [['ER diagrams', -40, 0], ['Relational algebra', -33, 0], ['Normalisation', -26, 1]] },
      { title: 'Unit 2: SQL and transactions', topics: [['Joins and subqueries', -15, 0], ['ACID properties', -7, 0], ['Concurrency control', 5, null], ['Indexing', 12, null]] },
    ],
  },
  {
    code: 'CS303', name: 'Web Development III', semester: 3, teacher: 'teacher1',
    units: [
      { title: 'Unit 1: Node.js basics', topics: [['Event loop and modules', -30, 0], ['File system and streams', -22, 0], ['npm and package.json', -16, 0]] },
      { title: 'Unit 2: Express', topics: [['Routing', -9, 0], ['Middleware', -3, 0], ['Error handling', 4, null], ['MVC structure', 10, null]] },
      { title: 'Unit 3: MongoDB', topics: [['Mongoose schemas', 17, null], ['Aggregation pipeline', 24, null]] },
    ],
  },
  {
    code: 'CS304', name: 'Nand to Tetris I', semester: 3, teacher: 'teacher2',
    units: [
      { title: 'Unit 1: Boolean logic', topics: [['Logic gates', -35, 0], ['HDL basics', -28, 0], ['ALU design', -20, 3]] },
      { title: 'Unit 2: Machine language', topics: [['Hack assembly', -10, null], ['Assembler design', -2, null], ['I/O with the screen', 8, null]] },
    ],
  },
];

const run = async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Subject.deleteMany({}), Topic.deleteMany({}), Progress.deleteMany({})]);

  const users = {};
  const people = [
    ['hod', 'Dr. Anita Rao', 'hod@syllabustrack.dev', 'hod'],
    ['teacher1', 'Prof. Meera Sharma', 'teacher1@syllabustrack.dev', 'teacher'],
    ['teacher2', 'Prof. Rohan Verma', 'teacher2@syllabustrack.dev', 'teacher'],
    ['student1', 'Yuvraj Singh', 'student1@syllabustrack.dev', 'student'],
    ['student2', 'Aarav Mehta', 'student2@syllabustrack.dev', 'student'],
  ];
  for (const [key, name, email, role] of people) {
    users[key] = await User.create({ name, email, password: PASSWORD, role, department: 'CSE', semester: role === 'student' ? 3 : undefined });
  }

  const coveredTopics = [];
  for (const s of SUBJECTS) {
    const subject = await Subject.create({
      code: s.code, name: s.name, semester: s.semester, department: 'CSE',
      teacher: users[s.teacher]._id, createdBy: users.hod._id,
      units: s.units.map((u, i) => ({ title: u.title, order: i })),
    });
    const docs = [];
    s.units.forEach((u, i) => {
      u.topics.forEach(([title, planned, delay]) => {
        docs.push({
          subject: subject._id, unit: subject.units[i]._id, title, plannedDate: day(planned),
          coveredOn: delay === null ? null : day(planned + delay),
          coveredBy: delay === null ? null : users[s.teacher]._id,
        });
      });
    });
    const created = await Topic.insertMany(docs);
    created.filter((t) => t.coveredOn).forEach((t) => coveredTopics.push(t));
  }

  // student1 has revised roughly every second covered topic
  const progress = coveredTopics
    .filter((_, i) => i % 2 === 0)
    .map((t) => ({ student: users.student1._id, topic: t._id, subject: t.subject, revised: true }));
  await Progress.insertMany(progress);

  console.log('Seeded. Log in with password', PASSWORD);
  people.forEach(([, , email, role]) => console.log(`  ${role.padEnd(8)} ${email}`));
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
