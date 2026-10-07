import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { AuthDialog } from './AuthDialog.jsx';
import { HomePage } from './content.jsx';
import { CoursePage } from './CoursePage.jsx';
import './portal.css';

export function Portal({ route }) {
  const [home, setHome] = useState(null);
  const [courses, setCourses] = useState([]);
  const [heading, setHeading] = useState('Popular Courses');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [session, setSession] = useState(null);
  const [auth, setAuth] = useState(null);
  const [pendingSlug, setPendingSlug] = useState('');
  const [menu, setMenu] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Montora AI';
    api('/api/portal/home').then((data) => {
      setHome(data);
      setCourses(data.popularCourses || []);
    }).catch((err) => setError(err.message));
    api('/api/portal/me').then((data) => setSession(data.student)).catch(() => setSession(null));
  }, []);

  async function loadCourses(nextQuery, nextCategory, nextHeading) {
    const params = new URLSearchParams();
    if (nextQuery) params.set('q', nextQuery);
    if (nextCategory) params.set('category', nextCategory);
    const rows = await api(`/api/portal/courses?${params.toString()}`);
    setCourses(rows);
    setHeading(nextHeading);
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
  }

  function onQuery(value, searchNow = false) {
    setQuery(value);
    setCategory('');
    if (searchNow) {
      loadCourses(value, '', value ? `Results for “${value}”` : 'Popular Courses').catch((err) => setError(err.message));
    }
  }

  function onSearch(event) {
    event.preventDefault();
    if (!query.trim()) {
      setHeading('Popular Courses');
      setCourses(home?.popularCourses || []);
      return;
    }
    loadCourses(query.trim(), '', `Results for “${query.trim()}”`).catch((err) => setError(err.message));
  }

  function onCategory(slug) {
    const match = (home?.categories || []).find((item) => item.linkSlug === slug);
    const label = String(match?.title || slug).replace(/\n/g, ' ');
    setCategory(slug);
    setQuery('');
    setMenu('');
    loadCourses('', slug, label).catch((err) => setError(err.message));
  }

  function openCourse(slug) {
    window.location.hash = `course/${encodeURIComponent(slug)}`;
  }

  async function enroll(slug) {
    await api('/api/portal/enroll', { method: 'POST', body: { courseSlug: slug } });
  }

  async function logout() {
    await api('/api/portal/logout', { method: 'POST' });
    setSession(null);
  }

  async function onAuthSuccess(student, enrolledFromRegister) {
    setSession(student);
    setAuth(null);
    if (pendingSlug && !enrolledFromRegister) await enroll(pendingSlug);
    if (pendingSlug) window.location.hash = `course/${encodeURIComponent(pendingSlug)}`;
    setPendingSlug('');
  }

  function footerAction(title) {
    if (title === 'About Us') {
      window.location.hash = 'home';
      document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (title === 'Resources') {
      window.location.hash = 'home';
      document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (title === 'Login / Sign Up') {
      setAuth(session ? null : 'login');
      if (session) logout().catch((err) => setError(err.message));
      return;
    }
    window.location.hash = 'home';
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
  }

  if (error && !home) {
    return (
      <div className="portal">
        <p className="portal-status">{error}. Start PostgreSQL, then run the API from backend on port 4000.</p>
      </div>
    );
  }
  if (!home) return <div className="portal"><p className="portal-status">Loading the home page…</p></div>;

  const brand = home.brand;
  return (
    <div className="portal">
      <header className="portal-nav">
        <div className="nav-inner">
          <button type="button" className="brand-lockup" onClick={() => { window.location.hash = 'home'; }}>
            {brand?.imageUrl && <img className="asset" alt="" src={brand.imageUrl} width={68} height={43} />}
            <span className="wordmark">
              <strong>{brand?.title} <span>{brand?.subtitle}</span></strong>
              <small>{brand?.body}</small>
            </span>
          </button>
          <nav className="nav-links">
            <span className="menu-wrap">
              <button type="button" aria-expanded={menu === 'courses'} onClick={() => setMenu(menu === 'courses' ? '' : 'courses')}>Explore Courses⌄</button>
              {menu === 'courses' && (
                <span className="menu">
                  {(home.categories || []).map((item) => (
                    <button key={item.id} type="button" onClick={() => onCategory(item.linkSlug)}>{String(item.title).replace(/\n/g, ' ')}</button>
                  ))}
                </span>
              )}
            </span>
            <button type="button" onClick={() => { setMenu(''); window.location.hash = 'home'; document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }); }}>About Us</button>
            <span className="menu-wrap">
              <button type="button" aria-expanded={menu === 'resources'} onClick={() => setMenu(menu === 'resources' ? '' : 'resources')}>Resources⌄</button>
              {menu === 'resources' && (
                <span className="menu">
                  <button type="button" onClick={() => { setMenu(''); document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }); }}>FAQs</button>
                  <button type="button" onClick={() => { window.location.hash = 'desk'; }}>Admissions desk</button>
                </span>
              )}
            </span>
            {session ? (
              <span className="nav-user">
                <span>{session.firstName}</span>
                <button type="button" className="portal-pill" onClick={() => logout().catch((err) => setError(err.message))}>Log out</button>
              </span>
            ) : (
              <button type="button" className="portal-pill" onClick={() => setAuth('login')}>Log in / Sign Up</button>
            )}
          </nav>
        </div>
      </header>
      {route.name === 'course' ? (
        <CoursePage
          slug={route.slug}
          session={session}
          onEnroll={enroll}
          onNeedAuth={(slug) => { setPendingSlug(slug); setAuth('register'); }}
        />
      ) : (
        <HomePage
          home={home}
          courses={courses}
          heading={heading}
          query={query}
          onQuery={onQuery}
          onSearch={onSearch}
          onCategory={onCategory}
          onOpenCourse={openCourse}
          onStart={() => (session ? document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' }) : setAuth('register'))}
        />
      )}
      <footer className="portal-footer">
        <div className="footer-inner">
          <p className="footer-brand">{home.footer?.title}</p>
          <div className="footer-links">
            {(home.footerLinks || []).map((link) => (
              <button key={link.id} type="button" onClick={() => footerAction(link.title)}>{link.title}</button>
            ))}
          </div>
          <div className="footer-social">
            {(home.footerSocial || []).map((item) => (
              item.extra?.href ? (
                <a key={item.id} className="social" href={item.extra.href} target="_blank" rel="noopener noreferrer">
                  {item.imageUrl && <img className="asset" alt="" src={item.imageUrl} width={16} height={16} />}
                  {item.title}
                </a>
              ) : (
                <span key={item.id} className="social">
                  {item.imageUrl && <img className="asset" alt="" src={item.imageUrl} width={16} height={16} />}
                  {item.title}
                </span>
              )
            ))}
          </div>
        </div>
      </footer>
      {auth && (
        <AuthDialog
          mode={auth}
          courseSlug={pendingSlug}
          onClose={() => setAuth(null)}
          onSuccess={onAuthSuccess}
        />
      )}
    </div>
  );
}
