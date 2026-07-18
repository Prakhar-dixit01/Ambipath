const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const Appointment = require('../models/Appointment');
const { protect } = require('../middleware/auth');

const createTransporter = () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
};

const TIME_SLOTS = [
  '10:00 AM - 11:00 AM',
  '11:00 AM - 12:00 PM',
  '12:00 PM - 01:00 PM',
  '02:00 PM - 03:00 PM',
  '03:00 PM - 04:00 PM',
  '04:00 PM - 05:00 PM',
  '05:00 PM - 06:00 PM',
];

// @route   GET /api/appointments/slots
router.get('/slots', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ success: false, message: 'Date is required' });

    const bookedSlots = Appointment.findBookedSlots(date);
    const availableSlots = TIME_SLOTS.filter(slot => !bookedSlots.includes(slot));

    res.json({ success: true, availableSlots, bookedSlots });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/appointments
router.post('/', async (req, res) => {
  try {
    const { studentName, studentEmail, studentPhone, date, timeSlot, course, message } = req.body;

    if (!studentName || !studentEmail || !studentPhone || !date || !timeSlot || !course) {
      return res.status(400).json({ success: false, message: 'All required fields must be filled' });
    }

    const existingBooking = Appointment.findBookedSlot(date, timeSlot);
    if (existingBooking) {
      return res.status(409).json({ success: false, message: 'This slot is already booked. Please choose another.' });
    }

    // Get studentId if logged in
    let studentId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET || 'ambipath_secret');
        studentId = decoded.id;
      } catch (e) { /* not logged in, fine */ }
    }

    const appointment = Appointment.create({ studentId, studentName, studentEmail, studentPhone, date, timeSlot, course, message: message || '' });

    const transporter = createTransporter();
    if (transporter) {
      transporter.sendMail({
        from: `"Ambipath Counseling" <${process.env.EMAIL_USER}>`,
        to: studentEmail,
        subject: '✅ Counseling Session Booked — Ambipath',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #0d2b6b, #1a56db); padding: 28px; text-align: center; color: white;">
              <h2 style="margin: 0;">Session Confirmed! 🎉</h2>
            </div>
            <div style="padding: 28px;">
              <p>Hi <strong>${studentName}</strong>,</p>
              <p>Your counseling session has been booked successfully.</p>
              <div style="background: #eff6ff; border-radius: 10px; padding: 20px; margin: 20px 0;">
                <p><strong>📅 Date:</strong> ${date}</p>
                <p><strong>⏰ Time:</strong> ${timeSlot}</p>
                <p><strong>📚 Topic:</strong> ${course}</p>
              </div>
              <p>Our counselor will call you on <strong>${studentPhone}</strong> at the scheduled time.</p>
              <p style="color: #64748b; font-size: 13px;">Need to reschedule? Call us at <a href="tel:7408285931">7408285931</a></p>
            </div>
          </div>
        `
      }).catch(e => console.error('Student email failed:', e.message));

      transporter.sendMail({
        from: `"Ambipath Website" <${process.env.EMAIL_USER}>`,
        to: 'ambipath.counseling@gmail.com',
        subject: `📅 New Appointment: ${studentName} — ${date} ${timeSlot}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; max-width: 500px;">
            <h2 style="color: #1a56db;">New Appointment Booked</h2>
            <p><strong>Name:</strong> ${studentName}</p>
            <p><strong>Email:</strong> ${studentEmail}</p>
            <p><strong>Phone:</strong> ${studentPhone}</p>
            <p><strong>Date:</strong> ${date}</p>
            <p><strong>Time:</strong> ${timeSlot}</p>
            <p><strong>Topic:</strong> ${course}</p>
            ${message ? `<p><strong>Message:</strong> ${message}</p>` : ''}
          </div>
        `
      }).catch(e => console.error('Admin email failed:', e.message));
    }

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully! You will receive a confirmation email.',
      appointmentId: appointment._id
    });
  } catch (error) {
    console.error('Appointment error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// @route   GET /api/appointments/my
router.get('/my', protect, async (req, res) => {
  try {
    const appointments = Appointment.findByEmail(req.user.email);
    res.json({ success: true, appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
