// routes/patients.js — Patient CRUD + status management
const express  = require('express');
const router   = express.Router();
const db       = require('../config/db');
const { verifyToken, adminOnly, staffOnly } = require('../middleware/auth');

// Generate short random tracking code (e.g. "PT-3X9KQ")
function generateCode() {
  return 'PT-' + Math.random().toString(36).substring(2, 7).toUpperCase();
}

// ── POST /api/patients/addPatient ─────────────────────────────
// Ambulance staff adds a new patient
router.post('/addPatient', verifyToken, staffOnly, async (req, res) => {
  try {
    const { name, age, gender, condition_desc, priority, ambulance_id, hospital_id } = req.body;

    if (!name)
      return res.status(400).json({ success: false, message: 'Patient name is required' });

    let code;
    let unique = false;
    while (!unique) {
      code = generateCode();
      const [check] = await db.query('SELECT id FROM patients WHERE tracking_code = ?', [code]);
      if (check.length === 0) unique = true;
    }

    const [result] = await db.query(
      `INSERT INTO patients (name, age, gender, condition_desc, priority, ambulance_id, hospital_id, tracking_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, age || null, gender || null, condition_desc || '', priority || 'medium',
       ambulance_id || null, hospital_id || null, code]
    );

    res.status(201).json({
      success: true,
      message:        'Patient added successfully',
      patient_id:     result.insertId,
      tracking_code:  code
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── GET /api/patients ─────────────────────────────────────────
// Admin: all patients with full info
router.get('/', verifyToken, adminOnly, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*,
             a.vehicle_no, a.driver_name, a.current_lat, a.current_lng,
             h.name  AS hospital_name,
             d.name  AS doctor_name, d.specialization
      FROM patients p
      LEFT JOIN ambulances a ON p.ambulance_id = a.id
      LEFT JOIN hospitals  h ON p.hospital_id  = h.id
      LEFT JOIN doctors    d ON p.doctor_id    = d.id
      ORDER BY
        FIELD(p.priority,'critical','high','medium','low'),
        p.created_at DESC
    `);
    res.json({ success: true, patients: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── GET /api/patients/track/:code ────────────────────────────
// Public: relative/patient tracks by code (no auth needed)
router.get('/track/:code', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.name, p.age, p.condition_desc, p.priority, p.status,
             a.vehicle_no, a.driver_name, a.current_lat, a.current_lng,
             h.name AS hospital_name, h.address AS hospital_address, h.phone AS hospital_phone,
             d.name AS doctor_name, d.specialization
      FROM patients p
      LEFT JOIN ambulances a ON p.ambulance_id = a.id
      LEFT JOIN hospitals  h ON p.hospital_id  = h.id
      LEFT JOIN doctors    d ON p.doctor_id    = d.id
      WHERE p.tracking_code = ?
    `, [req.params.code]);

    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Tracking code not found' });

    // Also get last 5 GPS points
    const [tracking] = await db.query(`
      SELECT latitude, longitude, recorded_at
      FROM tracking
      WHERE patient_id = (SELECT id FROM patients WHERE tracking_code = ?)
      ORDER BY recorded_at DESC LIMIT 5
    `, [req.params.code]);

    res.json({ success: true, patient: rows[0], tracking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── PUT /api/patients/:id/status ──────────────────────────────
// Admin updates patient status & assigns doctor
router.put('/:id/status', verifyToken, adminOnly, async (req, res) => {
  try {
    const { status, doctor_id, hospital_id } = req.body;
    const validStatuses = ['in_transit','admitted','stable','discharged','deceased'];

    if (status && !validStatuses.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    await db.query(
      `UPDATE patients SET
         status      = COALESCE(?, status),
         doctor_id   = COALESCE(?, doctor_id),
         hospital_id = COALESCE(?, hospital_id)
       WHERE id = ?`,
      [status || null, doctor_id || null, hospital_id || null, req.params.id]
    );

    // Mark doctor as busy if assigned
    if (doctor_id) {
      await db.query('UPDATE doctors SET available = 0 WHERE id = ?', [doctor_id]);
    }

    res.json({ success: true, message: 'Patient updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── GET /api/patients/:id ─────────────────────────────────────
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, a.vehicle_no, a.driver_name,
             h.name AS hospital_name, d.name AS doctor_name
      FROM patients p
      LEFT JOIN ambulances a ON p.ambulance_id = a.id
      LEFT JOIN hospitals  h ON p.hospital_id  = h.id
      LEFT JOIN doctors    d ON p.doctor_id    = d.id
      WHERE p.id = ?
    `, [req.params.id]);

    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Patient not found' });

    res.json({ success: true, patient: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
