const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Ensure db directory exists
const dbDir = path.join(__dirname);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const dbPath = path.join(__dirname, 'ambipath.db');
const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create all tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password TEXT,
    role TEXT DEFAULT 'student',
    is_active INTEGER DEFAULT 1,
    last_login TEXT,
    avatar TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    city TEXT DEFAULT '',
    stream TEXT DEFAULT '',
    education TEXT DEFAULT '',
    google_id TEXT DEFAULT '',
    phone_verified INTEGER DEFAULT 0,
    reset_password_token TEXT,
    reset_password_expiry TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    course TEXT NOT NULL,
    message TEXT,
    status TEXT DEFAULT 'Pending',
    notes TEXT,
    assigned_to TEXT,
    source TEXT DEFAULT 'Website',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    student_id TEXT,
    student_name TEXT NOT NULL,
    student_email TEXT NOT NULL,
    student_phone TEXT NOT NULL,
    date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    course TEXT NOT NULL,
    message TEXT DEFAULT '',
    status TEXT DEFAULT 'Pending',
    counselor_notes TEXT DEFAULT '',
    meeting_link TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS blogs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    excerpt TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT DEFAULT 'Career Guidance',
    tags TEXT DEFAULT '[]',
    cover_image TEXT DEFAULT '',
    author TEXT DEFAULT 'Ambipath Team',
    is_published INTEGER DEFAULT 0,
    views INTEGER DEFAULT 0,
    published_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS testimonials (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    course TEXT NOT NULL,
    college TEXT DEFAULT '',
    city TEXT DEFAULT '',
    text TEXT NOT NULL,
    rating INTEGER DEFAULT 5,
    avatar TEXT DEFAULT '',
    is_approved INTEGER DEFAULT 0,
    student_id TEXT,
    year TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    admin_id TEXT,
    admin_email TEXT,
    entity_id TEXT,
    entity_type TEXT,
    details TEXT,
    ip TEXT,
    timestamp TEXT DEFAULT (datetime('now'))
  );
`);

console.log('✅ SQLite database initialized at:', dbPath);

// ============ DATABASE SEEDING ============
try {
  // 1. Seed Admin User
  const adminCheck = db.prepare("SELECT count(*) as count FROM users WHERE role = 'admin'").get();
  if (adminCheck.count === 0) {
    const bcrypt = require('bcryptjs');
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync('Admin@Ambipath2024', salt);
    db.prepare(`
      INSERT INTO users (id, name, email, password, role, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run('admin-seed-id', 'Ambipath Admin', 'ambipath.counseling@gmail.com', hashedPassword, 'admin');
    console.log('🌱 Seeded default Admin user.');
  }

  // 2. Seed Testimonials
  const testCheck = db.prepare("SELECT count(*) as count FROM testimonials").get();
  if (testCheck.count === 0) {
    const seedTestimonials = [
      {
        id: 't-1', name: 'Aman Sharma', course: 'B.Tech CSE', college: 'BITS Goa',
        city: 'Delhi', text: 'Ambipath guided me perfectly to secure admission in BITS Goa. Their personalized counseling helped me evaluate options clearly.', rating: 5
      },
      {
        id: 't-2', name: 'Kriti Verma', course: 'MBA Management', college: 'Symbiosis Pune',
        city: 'Mumbai', text: 'Highly recommend Ambipath! They made the application and seat confirmation process extremely easy for private universities.', rating: 5
      },
      {
        id: 't-3', name: 'Rohan Mehta', course: 'MBBS Medical', college: 'Kasturba Medical College',
        city: 'Lucknow', text: 'Excellent support for medical counseling. They guided me through both UG and PG private seat structures correctly.', rating: 5
      }
    ];

    const stmt = db.prepare(`
      INSERT INTO testimonials (id, name, course, college, city, text, rating, is_approved)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    seedTestimonials.forEach(t => stmt.run(t.id, t.name, t.course, t.college, t.city, t.text, t.rating));
    console.log('🌱 Seeded default Testimonials data.');
  }

  // 3. Seed Blogs
  const blogCheck = db.prepare("SELECT count(*) as count FROM blogs").get();
  if (blogCheck.count === 0) {
    const seedBlogs = [
      {
        id: 'b-1', title: 'Top Private Engineering Colleges in India 2026', slug: 'top-private-engineering-colleges-2026',
        excerpt: 'Confused about private B.Tech options? Here is a breakdown of top colleges, eligibility and fees.',
        content: 'Choosing a private B.Tech institution requires careful analysis of parameters like placements, infrastructure, and fees. Colleges like BITS Pilani, VIT Vellore, and Manipal Academy stand out as premium options with excellent academic output. Ambipath offers direct admission counseling assistance to secure your seats in these premier universities.',
        category: 'Career Guidance'
      },
      {
        id: 'b-2', title: 'How to Choose Between PCM and PCB After Class 10', slug: 'choose-pcm-pcb-class-10',
        excerpt: 'PCM or PCB? Understand which stream matches your career goal and future scope.',
        content: 'Selecting your stream after class 10 is one of the most critical decisions. PCM opens doors to Engineering, Architecture, Data Science, and Defense, whereas PCB leads to MBBS, BDS, Pharmacy, Biotechnology, and Nursing. Evaluate your aptitude rather than following herd mentality. Contact our counselors today to schedule a detailed career assessment test.',
        category: 'Stream Selection'
      }
    ];

    const stmt = db.prepare(`
      INSERT INTO blogs (id, title, slug, excerpt, content, category, is_published, views)
      VALUES (?, ?, ?, ?, ?, ?, 1, 10)
    `);
    seedBlogs.forEach(b => stmt.run(b.id, b.title, b.slug, b.excerpt, b.content, b.category));
    console.log('🌱 Seeded default Blogs data.');
  }
} catch (err) {
  console.error('❌ Database seeding failed:', err.message);
}

module.exports = db;
