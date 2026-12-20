export default function Home() {
  return (
    <main className="landing-shell">
      <nav className="topbar" aria-label="Main navigation">
        <a className="wordmark" href="#home">{ {{projectNameJson}} }</a>
        <div className="nav-actions"><a href="#features">Overview</a><a className="button button-dark" href="/login">Sign in <span aria-hidden="true">↗</span></a></div>
      </nav>
      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span className="status-dot" /> A calmer way to move work forward</p>
          <h1>Make room for <em>meaningful</em> work.</h1>
          <p className="lede">A clear, private workspace for the projects you care about. Keep the next step visible and the busywork out of the way.</p>
          <div className="hero-actions"><a className="button button-accent" href="/login">Open your workspace <span aria-hidden="true">→</span></a><a className="text-link" href="#features">See how it works</a></div>
          <p className="quiet-note">Private by default · Built around your work</p>
        </div>
        <div className="hero-visual" aria-label="Preview of a focused project workspace">
          <div className="preview-window"><div className="preview-bar"><div className="window-dots"><i /><i /><i /></div><span>workspace / overview</span><span className="avatar">A</span></div>
            <div className="preview-content"><p className="preview-kicker">MONDAY, MAY 18</p><h2>Good morning, Alex.</h2><p className="preview-muted">Here’s what’s moving this week.</p>
              <div className="preview-stat"><div><span className="preview-label">ACTIVE PROJECTS</span><strong>04</strong></div><span className="preview-pill">↑ 2 this month</span></div>
              <div className="preview-task"><span className="task-check">✓</span><div><strong>Launch the new studio</strong><small>Design · Due Thursday</small></div><span className="task-tag">IN PROGRESS</span></div>
              <div className="preview-task"><span className="task-check empty" /><div><strong>Plan the next field visit</strong><small>Research · 3 tasks</small></div><span className="task-tag muted-tag">UP NEXT</span></div>
            </div>
          </div>
          <div className="floating-note"><span className="note-icon">✳</span><span><strong>Your focus, intact</strong><small>One clear next step.</small></span></div>
        </div>
      </section>
      <section className="feature-strip" id="features"><article><span className="feature-index">01 / CLARITY</span><h2>See the whole picture.</h2><p>Projects, tasks, and progress meet in one readable view.</p></article><article><span className="feature-index">02 / MOMENTUM</span><h2>Keep work moving.</h2><p>Small, practical steps make the next action easy to find.</p></article><article><span className="feature-index">03 / OWNERSHIP</span><h2>Work stays yours.</h2><p>Your workspace is private and backed by row-level access rules.</p></article></section>
      <footer className="site-footer"><span>Thoughtful tools for focused teams.</span><a href="/login">Enter workspace →</a></footer>
    </main>
  );
}
