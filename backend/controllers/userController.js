const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');

// GET /api/users/teachers  (HOD) - used to assign a teacher to a subject
exports.listTeachers = asyncHandler(async (req, res) => {
  const teachers = await User.find({ role: ROLES.TEACHER }).select('name email department').sort('name').lean();
  res.json({ success: true, teachers });
});
