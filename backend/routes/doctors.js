// routes/doctors.js — Doctor availability management
const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/auth');

// ── GET /api/doctors ──────────────────────────────────────────
router.get('/', verifyToken, async (req, res) => {
  try {
    const { hospital_id, available } = req.query;
    let query  = 'SELECT d.*, h.name AS hospital_name FROM doctors d JOIN hospitals h ON d.hospital_id = h.id';
    const params = [];

    const conditions = [];
    if (hospital_id) { conditions.push('d.hospital_id = ?'); params.push(hospital_id); }
    if (available !== undefined) { conditions.push('d.available = ?'); params.push(available === 'true' ? 1 : 0); }
    if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');

    const [rows] = await db.query(query, params);
    res.json({ success: true, doctors: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── PUT /api/doctors/:id/availability ────────────────────────
router.put('/:id/availability', verifyToken, adminOnly, async (req, res) => {
  try {
    const { available } = req.body;
    await db.query('UPDATE doctors SET available = ? WHERE id = ?', [available ? 1 : 0, req.params.id]);
    res.json({ success: true, message: 'Doctor availability updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
