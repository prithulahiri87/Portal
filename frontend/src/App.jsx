import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Accounts } from './views/Accounts.jsx';
import { Contacts } from './views/Contacts.jsx';
import { Dashboard } from './views/Dashboard.jsx';
import { Leads } from './views/Leads.jsx';
import { Opportunities } from './views/Opportunities.jsx';
import { Quotes } from './views/Quotes.jsx';
import { Students } from './views/Students.jsx';

const NAV = [
  ['dashboard', 'Desk'],
  ['leads', 'Leads'],
  ['accounts', 'Accounts'],
  ['students', 'Students'],
  ['contacts', 'Contacts'],
  ['opportunities', 'Opportunities'],
  ['quotes', 'Quotes'],
];

export function App() {
  const [view, setView] = useState('dashboard');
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
            <button key={id} type="button" className={view === id ? 'nav-on' : ''} onClick={() => setView(id)}>
              {label}
            </button>
          ))}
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
        {meta && view === 'contacts' && <Contacts meta={meta} />}
        {meta && view === 'opportunities' && <Opportunities meta={meta} />}
        {meta && view === 'quotes' && <Quotes meta={meta} />}
      </main>
    </div>
  );
}
