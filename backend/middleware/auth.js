const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// Protected route: needs a valid access token in "Authorization: Bearer <token>".
exports.protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('You are not logged in', 401);

  // Throws TokenExpiredError / JsonWebTokenError -> handled by errorHandler
  const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  const user = await User.findById(decoded.id);
  if (!user) throw new AppError('This account no longer exists', 401);

  req.user = user;
  next();
});

// RBAC: allow only the listed roles. Must run after protect.
exports.authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(`Role "${req.user ? req.user.role : 'guest'}" is not allowed to do this`, 403));
    }
    next();
  };
