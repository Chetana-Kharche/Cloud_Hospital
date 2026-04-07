// routes/reports.js — File upload to AWS S3
const express = require('express');
const router  = express.Router();
const multer  = require('multer');
const path    = require('path');
const db      = require('../config/db');
const { uploadToS3 } = require('../config/s3');
const { verifyToken, staffOnly } = require('../middleware/auth');

// Multer — store file in memory, then push to S3
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },   // 10 MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.jpg', '.jpeg', '.png'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files are allowed'));
    }
  }
});

// ── POST /api/reports/uploadReport ───────────────────────────
router.post('/uploadReport', verifyToken, staffOnly, upload.single('report'), async (req, res) => {
  try {
    if (!req.file)
      return res.status(400).json({ success: false, message: 'No file uploaded' });

    const { patient_id } = req.body;
    if (!patient_id)
      return res.status(400).json({ success: false, message: 'patient_id is required' });

    // Build a unique S3 key: reports/patient_5/1691234567_report.pdf
    const ext      = path.extname(req.file.originalname);
    const s3Key    = `reports/patient_${patient_id}/${Date.now()}${ext}`;
    const fileUrl  = await uploadToS3(req.file.buffer, s3Key, req.file.mimetype);

    // Save URL in DB
    await db.query(
      'INSERT INTO reports (patient_id, file_name, file_url, file_type) VALUES (?, ?, ?, ?)',
      [patient_id, req.file.originalname, fileUrl, req.file.mimetype]
    );

    res.status(201).json({ success: true, message: 'Report uploaded', file_url: fileUrl });
  } catch (err) {
    console.error(err);
    if (err.message.includes('Only PDF'))
      return res.status(400).json({ success: false, message: err.message });
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
});

// ── GET /api/reports/:patient_id ──────────────────────────────
router.get('/:patient_id', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM reports WHERE patient_id = ? ORDER BY uploaded_at DESC',
      [req.params.patient_id]
    );
    res.json({ success: true, reports: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
