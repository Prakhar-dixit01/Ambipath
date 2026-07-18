const db = require('../db/database');
const { v4: uuidv4 } = require('uuid');

const Testimonial = {
  create({ name, course, college = '', city = '', text, rating = 5, avatar = '', studentId = null, isApproved = false }) {
    const id = uuidv4();
    const year = new Date().getFullYear().toString();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO testimonials (id, name, course, college, city, text, rating, avatar, is_approved, student_id, year, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, course, college, city, text, rating, avatar, isApproved ? 1 : 0, studentId, year, now, now);
    return Testimonial.findById(id);
  },

  findById(id) {
    const row = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id);
    return row ? Testimonial._format(row) : null;
  },

  findApproved(limit = 20) {
    return db.prepare('SELECT * FROM testimonials WHERE is_approved = 1 ORDER BY created_at DESC LIMIT ?').all(limit).map(Testimonial._format);
  },

  findAll() {
    return db.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all().map(Testimonial._format);
  },

  updateApproval(id, isApproved) {
    db.prepare('UPDATE testimonials SET is_approved = ?, updated_at = ? WHERE id = ?').run(isApproved ? 1 : 0, new Date().toISOString(), id);
    return Testimonial.findById(id);
  },

  delete(id) {
    const t = Testimonial.findById(id);
    db.prepare('DELETE FROM testimonials WHERE id = ?').run(id);
    return t;
  },

  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      name: row.name,
      course: row.course,
      college: row.college || '',
      city: row.city || '',
      text: row.text,
      rating: row.rating,
      avatar: row.avatar || '',
      isApproved: row.is_approved === 1,
      studentId: row.student_id,
      year: row.year,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
};

module.exports = Testimonial;
