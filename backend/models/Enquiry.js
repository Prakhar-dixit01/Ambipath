const db = require('../db/database');
const { v4: uuidv4 } = require('uuid');

const Enquiry = {
  create({ name, phone, email, course, message = '', source = 'Website' }) {
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO enquiries (id, name, phone, email, course, message, source, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, phone, email.toLowerCase().trim(), course, message || '', source, now, now);
    return Enquiry.findById(id);
  },

  findById(id) {
    const row = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id);
    return row ? Enquiry._format(row) : null;
  },

  findByEmail(email) {
    const rows = db.prepare("SELECT * FROM enquiries WHERE LOWER(email) = LOWER(?) ORDER BY created_at DESC").all(email);
    return rows.map(Enquiry._format);
  },

  findAll({ status, course, search, page = 1, limit = 20 } = {}) {
    let where = '1=1';
    const params = [];
    if (status && status !== 'All') { where += ' AND status = ?'; params.push(status); }
    if (course && course !== 'All') { where += ' AND course = ?'; params.push(course); }
    if (search) {
      where += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const total = db.prepare(`SELECT COUNT(*) as c FROM enquiries WHERE ${where}`).get(...params).c;
    const rows = db.prepare(`SELECT * FROM enquiries WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    return { enquiries: rows.map(Enquiry._format), total };
  },

  findAllRaw() {
    return db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all().map(Enquiry._format);
  },

  count(conditions = {}) {
    let where = '1=1';
    const params = [];
    if (conditions.status) { where += ' AND status = ?'; params.push(conditions.status); }
    if (conditions.createdAtGte) { where += ' AND created_at >= ?'; params.push(conditions.createdAtGte); }
    return db.prepare(`SELECT COUNT(*) as c FROM enquiries WHERE ${where}`).get(...params).c;
  },

  updateStatus(id, { status, notes }) {
    const now = new Date().toISOString();
    const fields = ['status = ?', 'updated_at = ?'];
    const params = [status, now];
    if (notes !== undefined) { fields.push('notes = ?'); params.push(notes); }
    params.push(id);
    db.prepare(`UPDATE enquiries SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    return Enquiry.findById(id);
  },

  delete(id) {
    const enquiry = Enquiry.findById(id);
    db.prepare('DELETE FROM enquiries WHERE id = ?').run(id);
    return enquiry;
  },

  // Course-wise group
  groupByCourse() {
    return db.prepare("SELECT course as _id, COUNT(*) as count FROM enquiries GROUP BY course ORDER BY count DESC").all();
  },

  groupByStatus() {
    return db.prepare("SELECT status as _id, COUNT(*) as count FROM enquiries GROUP BY status").all();
  },

  leadTrend(fromDate) {
    return db.prepare(`
      SELECT strftime('%Y-%m-%d', created_at) as _id, COUNT(*) as count 
      FROM enquiries WHERE created_at >= ? 
      GROUP BY strftime('%Y-%m-%d', created_at) 
      ORDER BY _id ASC
    `).all(fromDate);
  },

  recentLeads(limit = 5) {
    return db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC LIMIT ?').all(limit).map(Enquiry._format);
  },

  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      course: row.course,
      message: row.message || '',
      status: row.status,
      notes: row.notes || '',
      assignedTo: row.assigned_to || '',
      source: row.source || 'Website',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
};

module.exports = Enquiry;
