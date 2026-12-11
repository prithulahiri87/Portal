import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { AuthDialog } from './AuthDialog.jsx';
import { ProfileDialog } from './ProfileDialog.jsx';
import { CoursePage } from './CoursePage.jsx';
import { ClassPage } from './ClassPage.jsx';
import { AcademyFooter, AcademyHome, AcademyNav } from './AcademyHome.jsx';
import { AboutPage, ContactPage, CoursesPopup, FaqPage, ResourcesPage } from './SitePages.jsx';
import { CrmPage } from './CrmPage.jsx';
import './portal.css';
import './academy.css';

export function Portal({ route }) {
  const [home, setHome] = useState(null);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [heading, setHeading] = useState('Class-wise learning progression');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [session, setSession] = useState(null);
  const [auth, setAuth] = useState(null);
  const [profile, setProfile] = useState(false);
  const [pendingSlug, setPendingSlug] = useState('');
  const [menu, setMenu] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'TechLearn Academy';
    api('/api/portal/home').then((data) => {
      setHome(data);
      setCourses(data.popularCourses || []);
      setClasses(data.classes || []);
    }).catch((err) => setError(err.message));
    api('/api/portal/me').then((data) => setSession(data.student)).catch(() => setSession(null));
  }, []);

  useEffect(() => {
    const grade = String(session?.gradeLevel || '');
    if (route.name === 'courses' && session && ['7', '8', '9', '10'].includes(grade)) {
      window.location.hash = `class/${grade}`;
    }
  }, [route.name, session]);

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
    if ((home?.classes || []).length) {
      const needle = value.trim().toLowerCase();
      setClasses((home.classes || []).filter((item) => !needle || `${item.grade} ${item.verb} ${item.summary}`.toLowerCase().includes(needle)));
      return;
    }
    if (searchNow) {
      loadCourses(value, '', value ? `Results for “${value}”` : 'Popular Courses').catch((err) => setError(err.message));
    }
  }

  function onSearch(event) {
    event.preventDefault();
    if ((home?.classes || []).length) {
      onQuery(query, true);
      return;
    }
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

  function openClass(grade) {
    window.location.hash = `class/${encodeURIComponent(grade)}`;
  }

  async function enroll(slug) {
    await api('/api/portal/enroll', { method: 'POST', body: { courseSlug: slug } });
  }

  async function logout() {
    await api('/api/portal/logout', { method: 'POST' });
    setSession(null);
    setProfile(false);
  }

  async function onAuthSuccess(student, grade) {
    setSession(student);
    setAuth(null);
    if (pendingSlug) {
      await enroll(pendingSlug);
      window.location.hash = `course/${encodeURIComponent(pendingSlug)}`;
      setPendingSlug('');
      return;
    }
    window.location.hash = grade ? `class/${encodeURIComponent(grade)}` : 'home';
  }

  function footerAction(title) {
    const pages = { 'About Us': 'about', Resources: 'resources', Contact: 'contact', Courses: 'courses' };
    if (pages[title]) {
      window.location.hash = pages[title];
      return;
    }
    if (title === 'Login / Sign Up') {
      window.location.hash = session ? 'home' : 'login';
      if (session) logout().catch((err) => setError(err.message));
      return;
    }
    window.location.hash = 'home';
  }

  if (error && !home) {
    return (
      <div className="portal">
        <p className="portal-status">{error}. Start PostgreSQL, then run the API from backend on port 4000.</p>
      </div>
    );
  }
  if (!home) return <div className="portal"><p className="portal-status">Loading the home page…</p></div>;

  function go(hash) {
    window.location.hash = hash;
  }

  function openCourses() {
    const grade = String(session?.gradeLevel || '');
    if (session && ['7', '8', '9', '10'].includes(grade)) {
      go(`class/${grade}`);
      return;
    }
    go('courses');
  }

  const page = ['login', 'signup', 'courses'].includes(route.name) ? 'home' : route.name;
  const popup = route.name === 'login' || route.name === 'signup' ? route.name : auth;

  return (
    <div className="portal academy-scroll">
      <div className="academy">
        <AcademyNav
          student={session}
          selected={page === 'class' ? 'courses' : page}
          onHome={() => go('home')}
          onCourses={openCourses}
          onAbout={() => go('about')}
          onResources={() => go('resources')}
          onFaq={() => go('faq')}
          onContact={() => go('contact')}
          onCrm={() => go('crm')}
          onLogin={() => go('login')}
          onSignup={() => go('signup')}
          onProfile={() => setProfile(true)}
          onLogout={() => {
            logout().then(() => go('home')).catch((err) => setError(err.message));
          }}
        />
        {route.name === 'class' ? (
          <ClassPage grade={route.grade} session={session} onNeedAuth={() => go('signup')} />
        ) : route.name === 'course' ? (
          <CoursePage
            slug={route.slug}
            session={session}
            onEnroll={enroll}
            onNeedAuth={(slug) => { setPendingSlug(slug); go('signup'); }}
          />
        ) : route.name === 'about' ? (
          <AboutPage onCourses={openCourses} />
        ) : route.name === 'resources' ? (
          <ResourcesPage />
        ) : route.name === 'faq' ? (
          <FaqPage onContact={() => go('contact')} />
        ) : route.name === 'contact' ? (
          <ContactPage />
        ) : route.name === 'crm' ? (
          <CrmPage />
        ) : (
          <AcademyHome onOpenClass={openClass} />
        )}
        <AcademyFooter
          compact={page === 'home'}
          onHome={() => go('home')}
          onCourses={openCourses}
          onAbout={() => go('about')}
          onResources={() => go('resources')}
          onContact={() => go('contact')}
        />
      </div>
      {profile && session && (
        <ProfileDialog
          student={session}
          onClose={() => setProfile(false)}
          onSaved={(student) => { setSession(student); setProfile(false); }}
        />
      )}
      {popup && (
        <AuthDialog
          mode={popup}
          onClose={() => { setAuth(null); if (route.name === 'login' || route.name === 'signup') go('home'); }}
          onSwitch={(next) => go(next === 'register' ? 'signup' : 'login')}
          onSuccess={onAuthSuccess}
        />
      )}
      {route.name === 'courses' && (
        <CoursesPopup onClose={() => go('home')} onOpenClass={openClass} />
      )}
    </div>
  );
}
