const express = require('express');
const router = express.Router();
const Blog = require('../models/Blog');
const { protect, adminOnly } = require('../middleware/auth');

// @route   GET /api/blog
router.get('/', async (req, res) => {
  try {
    const { category, page = 1, limit = 9 } = req.query;
    const { posts, total } = Blog.findAll({ category, page, limit, publishedOnly: true });

    res.json({
      success: true,
      posts,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/blog/:slug
router.get('/:slug', async (req, res) => {
  try {
    const post = Blog.findBySlug(req.params.slug);
    if (!post) return res.status(404).json({ success: false, message: 'Article not found' });

    Blog.incrementViews(post._id);
    res.json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// =================== ADMIN ROUTES ===================

// @route   GET /api/blog/admin/all
router.get('/admin/all', protect, adminOnly, async (req, res) => {
  try {
    const posts = Blog.findAllAdmin();
    res.json({ success: true, posts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/blog/admin/create
router.post('/admin/create', protect, adminOnly, async (req, res) => {
  try {
    const { title, excerpt, content, category, tags, coverImage, author, isPublished } = req.body;

    if (!title || !excerpt || !content) {
      return res.status(400).json({ success: false, message: 'Title, excerpt and content are required' });
    }

    let slug = title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();
    const existing = Blog.findBySlugAny(slug);
    if (existing) slug = `${slug}-${Date.now()}`;

    const post = Blog.create({
      title, slug, excerpt, content, category,
      author: author || 'Ambipath Team',
      tags: tags || [],
      coverImage: coverImage || '',
      isPublished: isPublished || false
    });

    res.status(201).json({ success: true, message: 'Article created successfully!', post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/blog/admin/:id
router.get('/admin/:id', protect, adminOnly, async (req, res) => {
  try {
    const post = Blog.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    res.json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/blog/admin/:id
router.patch('/admin/:id', protect, adminOnly, async (req, res) => {
  try {
    const post = Blog.update(req.params.id, req.body);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    res.json({ success: true, message: 'Article updated successfully!', post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/blog/admin/:id
router.delete('/admin/:id', protect, adminOnly, async (req, res) => {
  try {
    const post = Blog.delete(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    res.json({ success: true, message: 'Article deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
