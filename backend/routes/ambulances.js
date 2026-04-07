// routes/ambulances.js — Ambulance management
const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { verifyToken, adminOnly, staffOnly } = require('../middleware/auth');

// ── GET /api/ambulances ───────────────────────────────────────
router.get('/', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.*, u.name AS driver_full_name,
             COUNT(p.id) AS active_patients
      FROM ambulances a
      LEFT JOIN users    u ON u.id = a.driver_user_id
      LEFT JOIN patients p ON p.ambulance_id = a.id AND p.status = 'in_transit'
      GROUP BY a.id
    `);
    res.json({ success: true, ambulances: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── POST /api/ambulances ──────────────────────────────────────
router.post('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const { vehicle_no, driver_name, driver_user_id } = req.body;
    if (!vehicle_no || !driver_name)
      return res.status(400).json({ success: false, message: 'vehicle_no and driver_name required' });

    const [result] = await db.query(
      'INSERT INTO ambulances (vehicle_no, driver_name, driver_user_id) VALUES (?, ?, ?)',
      [vehicle_no, driver_name, driver_user_id || null]
    );
    res.status(201).json({ success: true, ambulance_id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── PUT /api/ambulances/:id/status ───────────────────────────
router.put('/:id/status', verifyToken, staffOnly, async (req, res) => {
  try {
    const { status } = req.body;
    const valid = ['available', 'dispatched', 'returning'];
    if (!valid.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    await db.query('UPDATE ambulances SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ success: true, message: 'Ambulance status updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
