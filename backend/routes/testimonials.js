const express = require('express');
const router = express.Router();
const Testimonial = require('../models/Testimonial');
const { protect, adminOnly } = require('../middleware/auth');

// @route   GET /api/testimonials
router.get('/', async (req, res) => {
  try {
    const testimonials = Testimonial.findApproved(20);
    res.json({ success: true, testimonials });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/testimonials
router.post('/', protect, async (req, res) => {
  try {
    const { name, course, college, city, text, rating } = req.body;

    if (!text || !course) {
      return res.status(400).json({ success: false, message: 'Text and course are required' });
    }

    const testimonial = Testimonial.create({
      name: name || req.user.name,
      course,
      college: college || '',
      city: city || '',
      text,
      rating: rating || 5,
      studentId: req.user._id || req.user.id,
      isApproved: false
    });

    res.status(201).json({
      success: true,
      message: 'Thank you! Your testimonial has been submitted for review.',
      testimonial
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/testimonials/admin/all
router.get('/admin/all', protect, adminOnly, async (req, res) => {
  try {
    const testimonials = Testimonial.findAll();
    res.json({ success: true, testimonials });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/testimonials/admin/:id/approve
router.patch('/admin/:id/approve', protect, adminOnly, async (req, res) => {
  try {
    const { isApproved } = req.body;
    const testimonial = Testimonial.updateApproval(req.params.id, isApproved);
    if (!testimonial) return res.status(404).json({ success: false, message: 'Testimonial not found' });

    res.json({
      success: true,
      message: isApproved ? 'Testimonial approved!' : 'Testimonial rejected',
      testimonial
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/testimonials/admin/:id
router.delete('/admin/:id', protect, adminOnly, async (req, res) => {
  try {
    const testimonial = Testimonial.delete(req.params.id);
    if (!testimonial) return res.status(404).json({ success: false, message: 'Testimonial not found' });
    res.json({ success: true, message: 'Testimonial deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
