export default function Home() {
  return (
    <div id="page-home" className="page active">
      <section className="hero" style={{ paddingTop: 0 }}>
        <div className="hero-bg"></div>
        <div className="hero-shapes">
          <div className="hero-circle-1"></div>
          <div className="hero-circle-2"></div>
          <div className="hero-dots" id="heroDots"></div>
        </div>
        <div className="container">
          <div className="hero-inner">
            <div className="hero-left">
              <div className="hero-badge">
                <div className="hero-badge-dot"></div>
                Admissions Open 2026–27
              </div>
              <h1 className="hero-title">
                Admissions Open –<br />Choose the Right<br /><span>Career Path</span>
              </h1>
              <p className="hero-desc">Expert career counseling and admission support for students across India and abroad. From 10th to Postgraduate — we guide every step of your journey.</p>
              <div className="hero-ctas">
                <a href="/enquiry" className="btn btn-gold" style={{ textDecoration: 'none' }}>Free Career Counseling</a>
                <a href="tel:7408285931" className="btn" style={{ background: 'rgba(255,255,255,0.15)', color: 'white', border: '2px solid rgba(255,255,255,0.4)', textDecoration: 'none' }}>Call Now</a>
              </div>
            </div>
            <div className="hero-right">
               {/* Simplified for now */}
               <div className="hero-card-float hero-float-1">
                <div className="hero-float-icon float-gold">⭐</div>
                <div className="hero-float-text"><strong>Top Counselors</strong><span>10+ Years Exp.</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
