const db = require('../db/database');
const { v4: uuidv4 } = require('uuid');

const Appointment = {
  create({ studentId, studentName, studentEmail, studentPhone, date, timeSlot, course, message = '' }) {
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO appointments (id, student_id, student_name, student_email, student_phone, date, time_slot, course, message, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, studentId || null, studentName, studentEmail.toLowerCase().trim(), studentPhone, date, timeSlot, course, message, now, now);
    return Appointment.findById(id);
  },

  findById(id) {
    const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    return row ? Appointment._format(row) : null;
  },

  findBookedSlot(date, timeSlot) {
    return db.prepare("SELECT * FROM appointments WHERE date = ? AND time_slot = ? AND status IN ('Pending','Confirmed')").get(date, timeSlot);
  },

  findBookedSlots(date) {
    return db.prepare("SELECT time_slot FROM appointments WHERE date = ? AND status IN ('Pending','Confirmed')").all(date).map(r => r.time_slot);
  },

  findByEmail(email) {
    return db.prepare('SELECT * FROM appointments WHERE LOWER(student_email) = LOWER(?) ORDER BY created_at DESC').all(email).map(Appointment._format);
  },

  findAll({ status, page = 1, limit = 20 } = {}) {
    let where = '1=1';
    const params = [];
    if (status && status !== 'All') { where += ' AND status = ?'; params.push(status); }
    const total = db.prepare(`SELECT COUNT(*) as c FROM appointments WHERE ${where}`).get(...params).c;
    const rows = db.prepare(`SELECT * FROM appointments WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    return { appointments: rows.map(Appointment._format), total };
  },

  update(id, { status, counselorNotes, meetingLink }) {
    const fields = ['updated_at = ?'];
    const params = [new Date().toISOString()];
    if (status) { fields.push('status = ?'); params.push(status); }
    if (counselorNotes !== undefined) { fields.push('counselor_notes = ?'); params.push(counselorNotes); }
    if (meetingLink !== undefined) { fields.push('meeting_link = ?'); params.push(meetingLink); }
    params.push(id);
    db.prepare(`UPDATE appointments SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    return Appointment.findById(id);
  },

  delete(id) {
    const appt = Appointment.findById(id);
    db.prepare('DELETE FROM appointments WHERE id = ?').run(id);
    return appt;
  },

  groupByStatus() {
    return db.prepare('SELECT status as _id, COUNT(*) as count FROM appointments GROUP BY status').all();
  },

  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      studentEmail: row.student_email,
      studentPhone: row.student_phone,
      date: row.date,
      timeSlot: row.time_slot,
      course: row.course,
      message: row.message || '',
      status: row.status,
      counselorNotes: row.counselor_notes || '',
      meetingLink: row.meeting_link || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
};

module.exports = Appointment;
