const express = require('express');
const router = express.Router();
const CareerApplication = require('../models/CareerApplication');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../utils/r2Upload');

// Public: Submit career application (uploads resume to Cloudflare R2 via utils/r2Upload)
router.post('/', upload.single('resume'), async (req, res) => {
  try {
    const { name, email, phone, qualification, position, experience, message } = req.body;
    if (!name || !email || !qualification) {
      return res.status(400).json({ success: false, message: 'Name, Email, and Qualification are required.' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload your resume.' });
    }

    const r2Base = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
    const resumeUrl = req.file.key && r2Base
      ? `${r2Base}/${req.file.key}`
      : req.file.location;

    const app = await CareerApplication.create({
      name,
      email,
      phone: phone || '',
      qualification,
      position: position || 'General Application',
      experience: experience || '',
      message: message || '',
      resumeUrl,
      resumeOriginalName: req.file.originalname,
    });

    res.status(201).json({ success: true, message: 'Application submitted successfully!', data: app });
  } catch (err) {
    console.error('Career submit error:', err);
    res.status(500).json({ success: false, message: 'Failed to submit application.' });
  }
});

// Admin: Get all career applications
router.get('/', authMiddleware, async (req, res) => {
  try {
    const list = await CareerApplication.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: list });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch career applications.' });
  }
});

module.exports = router;
