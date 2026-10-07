import { useEffect, useState } from 'react';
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

const NAV = [
  ['dashboard', 'Desk'],
  ['leads', 'Leads'],
  ['accounts', 'Accounts'],
  ['students', 'Students'],
  ['catalog', 'Courses'],
  ['contacts', 'Contacts'],
  ['opportunities', 'Opportunities'],
  ['quotes', 'Quotes'],
];

const DESK_VIEWS = new Set(NAV.map(([id]) => id));

function readHash() {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'desk' || hash.startsWith('desk/')) {
    const view = decodeURIComponent(hash.split('/')[1] || 'dashboard');
    return { name: 'desk', view: DESK_VIEWS.has(view) ? view : 'dashboard' };
  }
  if (hash.startsWith('course/')) {
    return { name: 'course', slug: decodeURIComponent(hash.slice('course/'.length)) };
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

  if (route.name !== 'desk') return <Portal route={route} />;
  return <Desk view={route.view} />;
}

function Desk({ view: routeView }) {
  const [view, setView] = useState(routeView);

  useEffect(() => {
    setView(routeView);
    document.title = 'Admissions desk';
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
        <p className="brand">SPL Education Portal</p>
        <p className="brand-sub">Educational admissions CRM</p>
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
        {meta && view === 'leads' && <Leads meta={meta} />}
        {meta && view === 'accounts' && <Accounts meta={meta} />}
        {meta && view === 'students' && <Students meta={meta} />}
        {meta && view === 'catalog' && <Catalog />}
        {meta && view === 'contacts' && <Contacts meta={meta} />}
        {meta && view === 'opportunities' && <Opportunities meta={meta} />}
        {meta && view === 'quotes' && <Quotes meta={meta} />}
      </main>
    </div>
  );
}
