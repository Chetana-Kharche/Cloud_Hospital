// routes/alerts.js — AWS SNS SMS notifications
const express   = require('express');
const router    = express.Router();
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const db        = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/auth');
require('dotenv').config();

const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId:     process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

/**
 * Send an SMS via AWS SNS
 * @param {string} phoneNumber  - E.164 format e.g. +919876543210
 * @param {string} message
 */
async function sendSMS(phoneNumber, message) {
  const params = {
    Message:     message,
    PhoneNumber: phoneNumber,         // Direct SMS (no topic needed)
    MessageAttributes: {
      'AWS.SNS.SMS.SMSType': {
        DataType:    'String',
        StringValue: 'Transactional'  // High priority
      }
    }
  };
  return await snsClient.send(new PublishCommand(params));
}

// ── POST /api/alerts/send ─────────────────────────────────────
// Admin manually sends alert
router.post('/send', verifyToken, adminOnly, async (req, res) => {
  try {
    const { patient_id, phone_number, alert_type, message } = req.body;
    if (!phone_number || !message)
      return res.status(400).json({ success: false, message: 'phone_number and message required' });

    await sendSMS(phone_number, message);

    // Log to DB
    await db.query(
      'INSERT INTO alerts (patient_id, alert_type, message, sent_to) VALUES (?, ?, ?, ?)',
      [patient_id || null, alert_type || 'manual', message, phone_number]
    );

    res.json({ success: true, message: 'SMS sent successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to send SMS: ' + err.message });
  }
});

// ── POST /api/alerts/critical ─────────────────────────────────
// Auto-alert when patient is marked critical
router.post('/critical', verifyToken, async (req, res) => {
  try {
    const { patient_id, hospital_phone } = req.body;

    const [rows] = await db.query(
      'SELECT name, priority, condition_desc FROM patients WHERE id = ?',
      [patient_id]
    );
    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Patient not found' });

    const p = rows[0];
    const msg = `🚨 CRITICAL ALERT: Patient ${p.name} is arriving in CRITICAL condition. ` +
                `Condition: ${p.condition_desc}. Prepare emergency team immediately.`;

    await sendSMS(hospital_phone, msg);

    await db.query(
      'INSERT INTO alerts (patient_id, alert_type, message, sent_to) VALUES (?, ?, ?, ?)',
      [patient_id, 'critical', msg, hospital_phone]
    );

    res.json({ success: true, message: 'Critical alert sent' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Alert failed: ' + err.message });
  }
});

// ── GET /api/alerts/:patient_id ───────────────────────────────
router.get('/:patient_id', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM alerts WHERE patient_id = ? ORDER BY sent_at DESC',
      [req.params.patient_id]
    );
    res.json({ success: true, alerts: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
