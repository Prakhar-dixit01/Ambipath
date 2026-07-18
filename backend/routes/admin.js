const express = require('express');
const router = express.Router();
const Enquiry = require('../models/Enquiry');
const User = require('../models/User');
const Audit = require('../models/Audit');
const Appointment = require('../models/Appointment');
const Blog = require('../models/Blog');
const Testimonial = require('../models/Testimonial');
const { protect, adminOnly } = require('../middleware/auth');

// Utility to create audit log
const createAuditLog = (req, action, entityId = null, entityType = null, details = null) => {
  try {
    Audit.create({
      action,
      adminId: req.user._id || req.user.id || 'admin',
      adminEmail: req.user.email,
      entityId,
      entityType,
      details,
      ip: req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress,
    });
  } catch (err) {
    console.error('Audit Logging Error:', err);
  }
};

// All admin routes require authentication + admin role
router.use(protect, adminOnly);

// @route   GET /api/admin/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const totalLeads = Enquiry.count();
    const pendingLeads = Enquiry.count({ status: 'Pending' });
    const contactedLeads = Enquiry.count({ status: 'Contacted' });
    const convertedLeads = Enquiry.count({ status: 'Converted' });
    const totalUsers = User.count({ role: 'student' });
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayLeads = Enquiry.count({ createdAtGte: todayStart.toISOString() });

    const courseStats = Enquiry.groupByCourse();
    const recentLeads = Enquiry.recentLeads(5);

    createAuditLog(req, 'Dashboard Viewed');

    res.json({
      success: true,
      stats: { totalLeads, pendingLeads, contactedLeads, convertedLeads, totalUsers, todayLeads },
      courseStats,
      recentLeads
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/admin/enquiries
router.get('/enquiries', async (req, res) => {
  try {
    const { status, course, page = 1, limit = 20, search } = req.query;
    const { enquiries, total } = Enquiry.findAll({ status, course, page, limit, search });

    res.json({
      success: true,
      enquiries,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });

    createAuditLog(req, 'Enquiries Viewed', null, 'Enquiry', `Filters: status=${status}, course=${course}, search=${search}`);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/admin/enquiries/:id/status
router.patch('/enquiries/:id/status', async (req, res) => {
  try {
    const { status, notes } = req.body;
    const validStatuses = ['Pending', 'Contacted', 'Converted', 'Not Interested'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const enquiry = Enquiry.updateStatus(req.params.id, { status, notes });
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }

    createAuditLog(req, 'Enquiry Status Updated', enquiry._id, 'Enquiry', `New status: ${status}`);
    res.json({ success: true, message: 'Status updated', enquiry });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/admin/enquiries/:id
router.delete('/enquiries/:id', async (req, res) => {
  try {
    const enquiry = Enquiry.delete(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }
    createAuditLog(req, 'Enquiry Deleted', req.params.id, 'Enquiry', `Enquiry of ${enquiry.name} removed`);
    res.json({ success: true, message: 'Enquiry deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/admin/enquiries/export/csv
router.get('/enquiries/export/csv', async (req, res) => {
  try {
    const enquiries = Enquiry.findAllRaw();

    const csvHeader = 'Name,Phone,Email,Course,Status,Message,Date\n';
    const csvRows = enquiries.map(e => {
      const date = new Date(e.createdAt).toLocaleDateString('en-IN');
      const message = (e.message || '').replace(/,/g, ';').replace(/\n/g, ' ');
      return `"${e.name}","${e.phone}","${e.email}","${e.course}","${e.status}","${message}","${date}"`;
    }).join('\n');

    const csv = csvHeader + csvRows;

    createAuditLog(req, 'Enquiries Exported to CSV');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=ambipath-leads-${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const { users, total } = User.findAll({ role: 'student', search, page, limit });

    res.json({
      success: true,
      users,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/admin/users/export/csv
router.get('/users/export/csv', async (req, res) => {
  try {
    const { users } = User.findAll({ role: 'student', limit: 100000 });

    const csvHeader = 'Name,Email,Phone,City,Stream,Education,Joined,Last Login\n';
    const csvRows = users.map(u => {
      const date = new Date(u.createdAt).toLocaleDateString('en-IN');
      const lastLogin = u.lastLogin ? new Date(u.lastLogin).toLocaleString('en-IN').replace(/,/g, '') : 'N/A';
      const city = (u.city || '').replace(/,/g, ';');
      return `"${u.name}","${u.email}","${u.phone || ''}","${city}","${u.stream || ''}","${u.education || ''}","${date}","${lastLogin}"`;
    }).join('\n');

    const csv = csvHeader + csvRows;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=ambipath-users-${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/admin/logins
router.get('/logins', async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const { users, total } = User.findWithRecentLogin({ search, page, limit });

    res.json({
      success: true,
      users,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ==================== APPOINTMENTS ====================

// @route   GET /api/admin/appointments
router.get('/appointments', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const { appointments, total } = Appointment.findAll({ status, page, limit });
    res.json({ success: true, appointments, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/admin/appointments/:id
router.patch('/appointments/:id', async (req, res) => {
  try {
    const { status, counselorNotes, meetingLink } = req.body;
    const appointment = Appointment.update(req.params.id, { status, counselorNotes, meetingLink });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    createAuditLog(req, 'Appointment Updated', appointment._id, 'Appointment', `Status: ${status}`);
    res.json({ success: true, message: 'Appointment updated', appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/admin/appointments/:id
router.delete('/appointments/:id', async (req, res) => {
  try {
    const appointment = Appointment.delete(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: 'Appointment deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ==================== BLOG ====================

// @route   GET /api/admin/blog
router.get('/blog', async (req, res) => {
  try {
    const posts = Blog.findAllAdmin();
    res.json({ success: true, posts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/admin/blog/:id
router.get('/blog/:id', async (req, res) => {
  try {
    const post = Blog.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/admin/blog
router.post('/blog', async (req, res) => {
  try {
    const { title, excerpt, content, category, tags, coverImage, author, isPublished } = req.body;
    if (!title || !excerpt || !content) {
      return res.status(400).json({ success: false, message: 'Title, excerpt and content are required' });
    }
    let slug = title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();
    const existing = Blog.findBySlugAny(slug);
    if (existing) slug = `${slug}-${Date.now()}`;

    const post = Blog.create({
      title, slug, excerpt, content,
      category: category || 'Career Guidance',
      author: author || 'Ambipath Team',
      tags: tags ? (typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags) : [],
      coverImage: coverImage || '',
      isPublished: !!isPublished
    });
    createAuditLog(req, 'Blog Post Created', post._id, 'Blog', post.title);
    res.status(201).json({ success: true, message: 'Article created!', post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/admin/blog/:id
router.patch('/blog/:id', async (req, res) => {
  try {
    const post = Blog.update(req.params.id, req.body);
    if (!post) return res.status(404).json({ success: false, message: 'Not found' });
    createAuditLog(req, 'Blog Post Updated', post._id, 'Blog', post.title);
    res.json({ success: true, message: 'Article updated!', post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/admin/blog/:id
router.delete('/blog/:id', async (req, res) => {
  try {
    const post = Blog.delete(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Not found' });
    createAuditLog(req, 'Blog Post Deleted', req.params.id, 'Blog', post.title);
    res.json({ success: true, message: 'Article deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ==================== TESTIMONIALS ====================

// @route   GET /api/admin/testimonials
router.get('/testimonials', async (req, res) => {
  try {
    const testimonials = Testimonial.findAll();
    res.json({ success: true, testimonials });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/admin/testimonials/:id
router.patch('/testimonials/:id', async (req, res) => {
  try {
    const { isApproved } = req.body;
    const t = Testimonial.updateApproval(req.params.id, isApproved);
    if (!t) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: isApproved ? 'Approved!' : 'Rejected', testimonial: t });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/admin/testimonials/:id
router.delete('/testimonials/:id', async (req, res) => {
  try {
    const t = Testimonial.delete(req.params.id);
    if (!t) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ==================== ANALYTICS ====================

// @route   GET /api/admin/analytics
router.get('/analytics', async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const fromDate = thirtyDaysAgo.toISOString();

    const leadTrend = Enquiry.leadTrend(fromDate);
    const courseWise = Enquiry.groupByCourse();
    const statusWise = Enquiry.groupByStatus();

    const total = Enquiry.count();
    const contacted = Enquiry.count({ status: 'Contacted' }) + Enquiry.count({ status: 'Converted' });
    const converted = Enquiry.count({ status: 'Converted' });

    const appointmentStats = Appointment.groupByStatus();

    res.json({
      success: true,
      analytics: {
        leadTrend,
        courseWise,
        statusWise,
        conversionFunnel: { total, contacted, converted },
        userTrend: [],
        appointmentStats
      }
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
