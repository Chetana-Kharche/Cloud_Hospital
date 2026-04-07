// routes/tracking.js — GPS location updates & history
const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { verifyToken, staffOnly } = require('../middleware/auth');

// ── POST /api/tracking/updateLocation ────────────────────────
// Ambulance staff sends current GPS coords
router.post('/updateLocation', verifyToken, staffOnly, async (req, res) => {
  try {
    const { patient_id, latitude, longitude, speed_kmh } = req.body;

    if (!patient_id || latitude == null || longitude == null)
      return res.status(400).json({ success: false, message: 'patient_id, latitude, longitude required' });

    // Validate coordinate ranges
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
      return res.status(400).json({ success: false, message: 'Invalid coordinates' });

    // 1. Insert into tracking history
    await db.query(
      `INSERT INTO tracking (patient_id, latitude, longitude, speed_kmh)
       VALUES (?, ?, ?, ?)`,
      [patient_id, latitude, longitude, speed_kmh || 0]
    );

    // 2. Update ambulance's current location
    await db.query(`
      UPDATE ambulances a
      JOIN patients p ON p.ambulance_id = a.id
      SET a.current_lat = ?, a.current_lng = ?
      WHERE p.id = ?
    `, [latitude, longitude, patient_id]);

    res.json({ success: true, message: 'Location updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── GET /api/tracking/:patient_id ────────────────────────────
// Get full route history for a patient
router.get('/:patient_id', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT latitude, longitude, speed_kmh, recorded_at
       FROM tracking WHERE patient_id = ?
       ORDER BY recorded_at ASC`,
      [req.params.patient_id]
    );
    res.json({ success: true, track: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── GET /api/tracking/live/all ────────────────────────────────
// Admin: latest position of ALL active ambulances
router.get('/live/all', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.id, a.vehicle_no, a.driver_name, a.current_lat, a.current_lng,
             p.id AS patient_id, p.name AS patient_name, p.priority, p.status
      FROM ambulances a
      LEFT JOIN patients p ON p.ambulance_id = a.id
                           AND p.status = 'in_transit'
      WHERE a.status = 'dispatched'
    `);
    res.json({ success: true, ambulances: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
