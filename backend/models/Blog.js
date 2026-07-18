const db = require('../db/database');
const { v4: uuidv4 } = require('uuid');

const Blog = {
  create({ title, slug, excerpt, content, category = 'Career Guidance', tags = [], coverImage = '', author = 'Ambipath Team', isPublished = false }) {
    const id = uuidv4();
    const now = new Date().toISOString();
    const publishedAt = isPublished ? now : null;
    db.prepare(`
      INSERT INTO blogs (id, title, slug, excerpt, content, category, tags, cover_image, author, is_published, published_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, slug, excerpt, content, category, JSON.stringify(tags), coverImage, author, isPublished ? 1 : 0, publishedAt, now, now);
    return Blog.findById(id);
  },

  findById(id) {
    const row = db.prepare('SELECT * FROM blogs WHERE id = ?').get(id);
    return row ? Blog._format(row) : null;
  },

  findBySlug(slug) {
    const row = db.prepare('SELECT * FROM blogs WHERE slug = ? AND is_published = 1').get(slug);
    return row ? Blog._format(row) : null;
  },

  findBySlugAny(slug) {
    const row = db.prepare('SELECT * FROM blogs WHERE slug = ?').get(slug);
    return row ? Blog._format(row) : null;
  },

  findAll({ category, page = 1, limit = 9, publishedOnly = true } = {}) {
    let where = publishedOnly ? 'is_published = 1' : '1=1';
    const params = [];
    if (category && category !== 'All') { where += ' AND category = ?'; params.push(category); }
    const total = db.prepare(`SELECT COUNT(*) as c FROM blogs WHERE ${where}`).get(...params).c;
    const rows = db.prepare(`SELECT id, title, slug, excerpt, category, tags, cover_image, author, is_published, views, published_at, created_at, updated_at FROM blogs WHERE ${where} ORDER BY ${publishedOnly ? 'published_at' : 'created_at'} DESC LIMIT ? OFFSET ?`)
      .all(...params, parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    return { posts: rows.map(Blog._format), total };
  },

  findAllAdmin() {
    const rows = db.prepare('SELECT id, title, slug, excerpt, category, tags, cover_image, author, is_published, views, published_at, created_at, updated_at FROM blogs ORDER BY created_at DESC').all();
    return rows.map(Blog._format);
  },

  incrementViews(id) {
    db.prepare('UPDATE blogs SET views = views + 1 WHERE id = ?').run(id);
  },

  update(id, data) {
    const allowed = ['title', 'excerpt', 'content', 'category', 'cover_image', 'author'];
    const fields = ['updated_at = ?'];
    const params = [new Date().toISOString()];
    for (const key of allowed) {
      if (data[key] !== undefined) { fields.push(`${key.replace(/([A-Z])/g, '_$1').toLowerCase()} = ?`); params.push(data[key]); }
    }
    if (data.tags !== undefined) { fields.push('tags = ?'); params.push(JSON.stringify(Array.isArray(data.tags) ? data.tags : data.tags.split(',').map(t => t.trim()))); }
    if (data.isPublished !== undefined) {
      fields.push('is_published = ?');
      params.push(data.isPublished ? 1 : 0);
      if (data.isPublished) { fields.push('published_at = ?'); params.push(new Date().toISOString()); }
    }
    if (data.coverImage !== undefined) { fields.push('cover_image = ?'); params.push(data.coverImage); }
    params.push(id);
    db.prepare(`UPDATE blogs SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    return Blog.findById(id);
  },

  delete(id) {
    const post = Blog.findById(id);
    db.prepare('DELETE FROM blogs WHERE id = ?').run(id);
    return post;
  },

  _format(row) {
    if (!row) return null;
    let tags = [];
    try { tags = JSON.parse(row.tags || '[]'); } catch (e) { tags = []; }
    return {
      _id: row.id,
      id: row.id,
      title: row.title,
      slug: row.slug,
      excerpt: row.excerpt,
      content: row.content,
      category: row.category,
      tags,
      coverImage: row.cover_image || '',
      author: row.author,
      isPublished: row.is_published === 1,
      views: row.views || 0,
      publishedAt: row.published_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
};

module.exports = Blog;
