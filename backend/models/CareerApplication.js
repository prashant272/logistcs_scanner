const mongoose = require('mongoose');

const careerApplicationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    qualification: { type: String, required: true, trim: true },
    position: { type: String, trim: true, default: 'General Application' },
    experience: { type: String, trim: true, default: '' },
    message: { type: String, trim: true, default: '' },
    resumeUrl: { type: String, required: true },
    resumeOriginalName: { type: String, default: '' },
    status: { type: String, enum: ['New', 'Reviewed', 'Shortlisted', 'Rejected'], default: 'New' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CareerApplication', careerApplicationSchema);
