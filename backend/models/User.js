const db = require('../db/database');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const User = {
  // Create a new user
  async create({ name, email, phone, password, role = 'student', googleId = '', avatar = '' }) {
    const id = uuidv4();
    const hashedPassword = password ? await bcrypt.hash(password, 12) : '';
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO users (id, name, email, phone, password, role, google_id, avatar, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, name, email.toLowerCase().trim(), phone || '', hashedPassword, role, googleId, avatar, now, now);
    return User.findById(id);
  },

  findById(id) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return row ? User._format(row) : null;
  },

  findOne(conditions) {
    if (conditions.email) {
      const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(conditions.email);
      return row ? User._format(row) : null;
    }
    if (conditions.googleId) {
      const row = db.prepare('SELECT * FROM users WHERE google_id = ?').get(conditions.googleId);
      return row ? User._format(row) : null;
    }
    if (conditions.resetPasswordToken) {
      const row = db.prepare('SELECT * FROM users WHERE reset_password_token = ? AND reset_password_expiry > ?').get(conditions.resetPasswordToken, new Date().toISOString());
      return row ? User._format(row) : null;
    }
    return null;
  },

  // Find by email OR phone (for duplicate check)
  findByEmailOrPhone(email, phone) {
    const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR phone = ?').get(email, phone);
    return row ? User._format(row) : null;
  },

  // Find by googleId OR email
  findByGoogleOrEmail(googleId, email) {
    const row = db.prepare('SELECT * FROM users WHERE google_id = ? OR LOWER(email) = LOWER(?)').get(googleId, email);
    return row ? User._format(row) : null;
  },

  findByIdWithPassword(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },

  findByEmailWithPassword(email) {
    return db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email);
  },

  findAll({ role, search, page = 1, limit = 20 } = {}) {
    let query = 'SELECT * FROM users WHERE 1=1';
    const params = [];
    if (role) { query += ' AND role = ?'; params.push(role); }
    if (search) {
      query += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const total = db.prepare(`SELECT COUNT(*) as count FROM users WHERE 1=1${role ? ' AND role = ?' : ''}${search ? ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)' : ''}`).get(...params).count;
    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    const rows = db.prepare(query).all(...params);
    return { users: rows.map(User._format), total };
  },

  findWithRecentLogin({ search, page = 1, limit = 20 } = {}) {
    let query = "SELECT * FROM users WHERE role = 'student' AND last_login IS NOT NULL";
    const params = [];
    if (search) {
      query += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as count');
    const total = db.prepare(countQuery).get(...params).count;
    query += ' ORDER BY last_login DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    const rows = db.prepare(query).all(...params);
    return { users: rows.map(User._format), total };
  },

  count({ role } = {}) {
    if (role) return db.prepare('SELECT COUNT(*) as c FROM users WHERE role = ?').get(role).c;
    return db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  },

  update(id, data) {
    const fields = [];
    const values = [];
    const allowed = ['name', 'phone', 'bio', 'city', 'stream', 'education', 'avatar', 'role', 'last_login', 'google_id', 'reset_password_token', 'reset_password_expiry', 'is_active'];
    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    }
    if (data.password) {
      fields.push('password = ?');
      values.push(data.password);
    }
    if (fields.length === 0) return User.findById(id);
    fields.push("updated_at = ?");
    values.push(new Date().toISOString());
    values.push(id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return User.findById(id);
  },

  async updatePassword(id, newPassword) {
    const hashed = await bcrypt.hash(newPassword, 12);
    db.prepare("UPDATE users SET password = ?, reset_password_token = NULL, reset_password_expiry = NULL, updated_at = ? WHERE id = ?")
      .run(hashed, new Date().toISOString(), id);
  },

  async comparePassword(candidatePassword, hashedPassword) {
    return bcrypt.compare(candidatePassword, hashedPassword);
  },

  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      isActive: row.is_active === 1,
      lastLogin: row.last_login,
      avatar: row.avatar || '',
      bio: row.bio || '',
      city: row.city || '',
      stream: row.stream || '',
      education: row.education || '',
      googleId: row.google_id || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
};

module.exports = User;
