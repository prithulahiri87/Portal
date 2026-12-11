import { lazy, Suspense, useEffect, useState } from 'react';
import { api } from './api.js';
import { Accounts } from './views/Accounts.jsx';
import { Contacts } from './views/Contacts.jsx';
import { Dashboard } from './views/Dashboard.jsx';
import { Leads } from './views/Leads.jsx';
import { Opportunities } from './views/Opportunities.jsx';
import { Quotes } from './views/Quotes.jsx';
import { Portal } from './portal/Portal.jsx';
import { Students } from './views/Students.jsx';
import { Catalog } from './views/Catalog.jsx';
import { Courses } from './views/Courses.jsx';
import { Teachers } from './views/Teachers.jsx';
import { Assignments } from './views/Assignments.jsx';
import { Records } from './views/Records.jsx';
import { Admin } from './views/Admin.jsx';

const CourseAssistant = import.meta.env.DEV
  ? lazy(() => import('./portal/CourseAssistant.jsx').then((module) => ({
    default: module.CourseAssistant,
  })))
  : null;

const NAV = [
  ['dashboard', 'Desk'],
  ['admin', 'Admin'],
  ['leads', 'Leads'],
  ['accounts', 'Accounts'],
  ['students', 'Students'],
  ['enrollments', 'Enrollments'],
  ['courses', 'Courses'],
  ['boards', 'Boards'],
  ['subjects', 'Subjects'],
  ['learning-modules', 'Learning modules'],
  ['school-classes', 'School classes'],
  ['class-modules', 'Class modules'],
  ['progress', 'Progress'],
  ['expertise', 'Teacher expertise'],
  ['student-teachers', 'Student teachers'],
  ['lessons', 'Lessons'],
  ['modules', 'Modules'],
  ['module-files', 'Module files'],
  ['teachers', 'Teachers'],
  ['assignments', 'Assignments'],
  ['questions', 'Questions'],
  ['student-work', 'Student work'],
  ['answers', 'Answers'],
  ['catalog', 'Catalog'],
  ['contacts', 'Contacts'],
  ['opportunities', 'Opportunities'],
  ['quotes', 'Quotes'],
  ['quote-lines', 'Quote lines'],
  ['documents', 'Documents'],
  ['portal-pages', 'Portal pages'],
  ['media', 'Media'],
  ['sessions', 'Sessions'],
];

const RECORD_TABS = new Set([
  'enrollments',
  'boards',
  'subjects',
  'learning-modules',
  'school-classes',
  'class-modules',
  'progress',
  'expertise',
  'student-teachers',
  'lessons',
  'modules',
  'module-files',
  'questions',
  'student-work',
  'answers',
  'quote-lines',
  'documents',
  'portal-pages',
  'media',
  'sessions',
]);

const DESK_VIEWS = new Set(NAV.map(([id]) => id));

function readHash() {
  const hash = window.location.hash.replace(/^#/, '');
  if (import.meta.env.DEV && hash === 'synthetic-chat-demo') {
    return { name: 'synthetic-chat-demo' };
  }
  if (hash === 'desk' || hash.startsWith('desk/')) {
    const view = decodeURIComponent(hash.split('/')[1] || 'dashboard');
    return { name: 'desk', view: DESK_VIEWS.has(view) ? view : 'dashboard' };
  }
  if (hash.startsWith('course/')) {
    return { name: 'course', slug: decodeURIComponent(hash.slice('course/'.length)) };
  }
  if (hash.startsWith('class/')) {
    const rest = decodeURIComponent(hash.slice('class/'.length));
    const [grade, extra] = rest.split('/');
    return { name: 'class', grade, boards: extra === 'boards' };
  }
  if (['about', 'resources', 'faq', 'contact', 'crm', 'login', 'signup', 'courses'].includes(hash)) {
    return { name: hash };
  }
  return { name: 'home' };
}

export function App() {
  const [route, setRoute] = useState(readHash);

  useEffect(() => {
    const sync = () => setRoute(readHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  if (import.meta.env.DEV && route.name === 'synthetic-chat-demo') {
    return (
      <Suspense fallback={<p>Loading Simulation Mode…</p>}>
        {CourseAssistant && <CourseAssistant />}
      </Suspense>
    );
  }
  if (route.name !== 'desk') return <Portal route={route} />;
  return <Desk view={route.view} />;
}

function Desk({ view: routeView }) {
  const [view, setView] = useState(routeView);

  useEffect(() => {
    setView(routeView);
    const label = NAV.find(([id]) => id === routeView)?.[1] || 'Desk';
    document.title = `Montora AI · ${label}`;
  }, [routeView]);

  function open(id) {
    window.location.hash = `desk/${id}`;
  }
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/meta').then(setMeta).catch((err) => setError(err.message));
  }, []);

  return (
    <div className="app">
      <aside className="rail">
        <button type="button" className="brand-lockup" onClick={() => open('dashboard')}>
          <img className="brand-logo" src="/portal/montora-logo.jpg" alt="Montora AI Education Institute" />
        </button>
        <nav>
          {NAV.map(([id, label]) => (
            <button key={id} type="button" className={view === id ? 'nav-on' : ''} onClick={() => open(id)}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => { window.location.hash = 'home'; }}>Portal home</button>
        </nav>
      </aside>
      <main>
        {error && (
          <section className="panel">
            <h1>API is not reachable</h1>
            <p>{error}</p>
            <p>Start PostgreSQL, then run the API from <code>backend</code> on port 4000. Steps are in the project README.</p>
          </section>
        )}
        {!error && !meta && <p className="muted">Loading the admissions desk…</p>}
        {meta && view === 'dashboard' && <Dashboard />}
        {meta && view === 'admin' && <Admin />}
        {meta && view === 'leads' && <Leads meta={meta} />}
        {meta && view === 'accounts' && <Accounts meta={meta} />}
        {meta && view === 'students' && <Students meta={meta} />}
        {meta && view === 'courses' && <Courses />}
        {meta && view === 'teachers' && <Teachers />}
        {meta && view === 'assignments' && <Assignments />}
        {meta && view === 'catalog' && <Catalog />}
        {meta && view === 'contacts' && <Contacts meta={meta} />}
        {meta && view === 'opportunities' && <Opportunities meta={meta} />}
        {meta && view === 'quotes' && <Quotes meta={meta} />}
        {meta && RECORD_TABS.has(view) && <Records table={view} />}
      </main>
    </div>
  );
}
