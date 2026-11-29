const mongoose = require('mongoose');

// One document per (student, topic) - the student's own "revised" tick.
const progressSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    topic: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    revised: { type: Boolean, default: true },
    revisedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

progressSchema.index({ student: 1, topic: 1 }, { unique: true }); // a student can tick a topic only once
progressSchema.index({ student: 1, subject: 1, revised: 1 });

module.exports = mongoose.model('Progress', progressSchema);
