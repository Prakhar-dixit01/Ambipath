export default function Footer() {
  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="nav-logo" style={{ cursor: 'default' }}>
              <div className="nav-logo-icon">
                <svg viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
              </div>
              <div>
                <div className="nav-logo-name" style={{ color: 'white' }}>Ambipath</div>
                <div className="nav-logo-tagline" style={{ color: 'rgba(255,255,255,0.7)' }}>Admissions & Career Counseling</div>
              </div>
            </div>
            <p className="footer-brand-desc">Expert career counseling and admission support for students preparing for engineering, medical, commerce, arts, and study abroad.</p>
          </div>
          <div>
            <h4 className="footer-col-title">Quick Links</h4>
            <div className="footer-links">
              <a href="/" className="footer-link">Home</a>
              <a href="/courses" className="footer-link">Courses & Colleges</a>
              <a href="/guidance" className="footer-link">Career Guidance</a>
            </div>
          </div>
          <div>
            <h4 className="footer-col-title">Admissions</h4>
            <div className="footer-links">
              <a href="/admissions" className="footer-link">10th Direct Admission</a>
              <a href="/admissions" className="footer-link">12th Direct Admission</a>
              <a href="/enquiry" className="footer-link">Scholarships Support</a>
            </div>
          </div>
          <div>
            <h4 className="footer-col-title">Contact Us</h4>
            <div className="footer-links">
              <a href="tel:7408285931" className="footer-link">📞 +91 7408285931</a>
              <a href="mailto:ambipath.counseling@gmail.com" className="footer-link">✉️ Email Us</a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-copy">© 2026 Ambipath Admissions & Career Counseling. All rights reserved.</div>
        </div>
      </div>
    </footer>
  );
}
