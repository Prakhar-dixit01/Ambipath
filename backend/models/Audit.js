const db = require('../db/database');
const { v4: uuidv4 } = require('uuid');

const Audit = {
  create({ action, adminId, adminEmail, entityId = null, entityType = null, details = null, ip = null }) {
    const id = uuidv4();
    const now = new Date().toISOString();
    try {
      db.prepare(`
        INSERT INTO audit_logs (id, action, admin_id, admin_email, entity_id, entity_type, details, ip, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, action, adminId || 'admin', adminEmail || '', entityId, entityType, details, ip, now);
    } catch (err) {
      console.error('Audit log failed:', err.message);
    }
    return { id };
  }
};

module.exports = Audit;
