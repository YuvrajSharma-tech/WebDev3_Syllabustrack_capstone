const mongoose = require('mongoose');

const topicSchema = new mongoose.Schema(
  {
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    unit: { type: mongoose.Schema.Types.ObjectId, required: true }, // _id of a unit inside the subject
    title: {
      type: String,
      required: [true, 'Topic title is required'],
      trim: true,
      maxlength: [160, 'Topic title must be at most 160 characters'],
    },
    plannedDate: { type: Date, required: [true, 'Planned date is required'] },
    coveredOn: { type: Date, default: null }, // actual date, set by the teacher
    coveredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

topicSchema.index({ subject: 1, unit: 1, plannedDate: 1 }); // topic lists + the coverage aggregation
topicSchema.index({ subject: 1, coveredOn: 1 });

module.exports = mongoose.model('Topic', topicSchema);
