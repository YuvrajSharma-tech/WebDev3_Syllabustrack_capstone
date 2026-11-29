const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { ROLES } = require('../config/constants');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name must be at most 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: { values: Object.values(ROLES), message: 'Role must be student, teacher or hod' },
      default: ROLES.STUDENT,
    },
    department: { type: String, trim: true, maxlength: 60 },
    semester: { type: Number, min: [1, 'Semester must be 1-8'], max: [8, 'Semester must be 1-8'] },
    // hashed refresh tokens (one per logged-in device, newest 5 kept)
    refreshTokens: { type: [String], select: false, default: [] },
  },
  { timestamps: true }
);

// Validation runs before this hook, so the 8-character rule applies to the plain password.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toPublic = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    department: this.department,
    semester: this.semester,
  };
};

module.exports = mongoose.model('User', userSchema);
