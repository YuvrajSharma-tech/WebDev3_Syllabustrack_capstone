const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signAccessToken, signRefreshToken, hashToken } = require('../utils/tokens');
const { ROLES } = require('../config/constants');

// Creates a token pair and remembers the refresh token (hashed) on the user.
const issueTokens = async (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokens = [...(user.refreshTokens || []), hashToken(refreshToken)].slice(-5);
  await user.save({ validateBeforeSave: false });
  return { accessToken, refreshToken };
};

const inviteCodes = () => ({
  [ROLES.TEACHER]: process.env.TEACHER_INVITE_CODE,
  [ROLES.HOD]: process.env.HOD_INVITE_CODE,
});

// POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role = ROLES.STUDENT, department, semester, inviteCode } = req.body;

  if (!Object.values(ROLES).includes(role)) throw new AppError('Role must be student, teacher or hod', 400);

  // Teachers and HODs need the invite code, otherwise anyone could make themselves HOD.
  if (role !== ROLES.STUDENT) {
    const expected = inviteCodes()[role];
    if (!expected) throw new AppError(`Registration as ${role} is disabled`, 403);
    if (inviteCode !== expected) throw new AppError(`Invalid invite code for ${role}`, 403);
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    department,
    semester: role === ROLES.STUDENT ? semester || undefined : undefined,
  });

  const tokens = await issueTokens(user);
  res.status(201).json({ success: true, user: user.toPublic(), ...tokens });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required', 400);

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password +refreshTokens');
  if (!user || !(await user.comparePassword(String(password)))) {
    throw new AppError('Incorrect email or password', 401);
  }

  const tokens = await issueTokens(user);
  res.json({ success: true, user: user.toPublic(), ...tokens });
});

// POST /api/auth/refresh  - rotates the refresh token
exports.refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new AppError('Refresh token is required', 400);

  let payload;
  try {
    payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (err) {
    throw new AppError('Session expired, please log in again', 401, 'REFRESH_INVALID');
  }

  const user = await User.findById(payload.id).select('+refreshTokens');
  const hash = hashToken(refreshToken);
  if (!user || !user.refreshTokens.includes(hash)) {
    throw new AppError('Session expired, please log in again', 401, 'REFRESH_INVALID');
  }

  user.refreshTokens = user.refreshTokens.filter((h) => h !== hash); // old token can't be reused
  const tokens = await issueTokens(user);
  res.json({ success: true, user: user.toPublic(), ...tokens });
});

// POST /api/auth/logout
exports.logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  const decoded = refreshToken ? jwt.decode(refreshToken) : null;
  if (decoded && decoded.id) {
    await User.updateOne({ _id: decoded.id }, { $pull: { refreshTokens: hashToken(refreshToken) } });
  }
  res.json({ success: true, message: 'Logged out' });
});

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toPublic() });
});
