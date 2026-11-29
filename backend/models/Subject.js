const mongoose = require('mongoose');

// Units live inside the subject; topics are in their own collection and point to a unit.
const unitSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Unit title is required'],
    trim: true,
    maxlength: [120, 'Unit title must be at most 120 characters'],
  },
  order: { type: Number, default: 0 },
});

const subjectSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Subject code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [20, 'Subject code must be at most 20 characters'],
    },
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      maxlength: [120, 'Subject name must be at most 120 characters'],
    },
    department: { type: String, trim: true, maxlength: 60, default: 'CSE' },
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be 1-8'],
      max: [8, 'Semester must be 1-8'],
    },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    units: {
      type: [unitSchema],
      validate: [(arr) => arr.length > 0, 'A subject needs at least one unit'],
    },
  },
  { timestamps: true }
);

subjectSchema.index({ teacher: 1 }); // teacher's "my subjects" query
subjectSchema.index({ semester: 1, department: 1 }); // student filters

module.exports = mongoose.model('Subject', subjectSchema);
