'use client';
import Link from 'next/link';
import { useState } from 'react';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <nav id="navbar">
        <div className="nav-inner">
          <Link href="/" className="nav-logo" style={{ textDecoration: 'none' }}>
            <div className="nav-logo-icon">
              <svg viewBox="0 0 24 24">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div>
              <div className="nav-logo-name">Ambipath</div>
              <div className="nav-logo-tagline">Admissions & Career Counseling</div>
            </div>
          </Link>
          <div className="nav-links">
            <Link href="/" className="nav-link active" style={{ textDecoration: 'none' }}>Home</Link>
            <Link href="/admissions" className="nav-link" style={{ color: '#d97706', fontWeight: 700, textDecoration: 'none' }}>10th & 12th Admission</Link>
            <Link href="/courses" className="nav-link" style={{ textDecoration: 'none' }}>Courses</Link>
            <Link href="/guidance" className="nav-link" style={{ textDecoration: 'none' }}>Career Guidance</Link>
            <Link href="/enquiry" className="nav-link" style={{ textDecoration: 'none' }}>Enquiry</Link>
            <Link href="/contact" className="nav-link" style={{ textDecoration: 'none' }}>Contact</Link>
          </div>
          <div className="nav-actions" id="navActions">
            <Link href="/login" className="nav-btn nav-btn-outline" style={{ textDecoration: 'none' }}>Login</Link>
            <Link href="/enquiry" className="nav-btn nav-btn-fill" style={{ textDecoration: 'none' }}>Enquiry</Link>
          </div>
          <button className="hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
            <span></span><span></span><span></span>
          </button>
        </div>
      </nav>

      {/* MOBILE MENU */}
      <div className={`mobile-menu ${menuOpen ? 'open' : ''}`} id="mobileMenu" style={{ display: menuOpen ? 'flex' : 'none' }}>
        <Link href="/" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Home</Link>
        <Link href="/admissions" className="mobile-nav-link" style={{ color: '#d97706', fontWeight: 700, textDecoration: 'none' }} onClick={() => setMenuOpen(false)}>10th & 12th Direct Admission</Link>
        <Link href="/courses" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Courses</Link>
        <Link href="/guidance" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Career Guidance</Link>
        <Link href="/enquiry" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Enquiry</Link>
        <Link href="/contact" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Contact</Link>
        <Link href="/login" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Login</Link>
        <Link href="/register" className="mobile-nav-link" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>Register Free</Link>
      </div>
    </>
  );
}
