import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { Banner } from '../components.jsx';

export function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/dashboard').then(setData).catch((err) => setError(err.message));
  }, []);

  const max = Math.max(...(data?.pipeline.map((row) => row.amount) || [1]), 1);
  const leadMax = Math.max(...(data?.leadsByStatus.map((row) => row.count) || [1]), 1);

  return (
    <section>
      <h1>Admissions desk</h1>
      <p className="lede">Pipeline for schools, families, and corporate academies. Tuition sits on opportunities. Files stay in the lake.</p>
      <Banner message={error} />
      {data && (
        <>
          <div className="stats">
            <div className="stat"><strong>{data.accounts}</strong><span>Accounts</span></div>
            <div className="stat"><strong>{data.contacts}</strong><span>Contacts</span></div>
            <div className="stat"><strong>{data.students}</strong><span>Students</span></div>
            <div className="stat"><strong>{data.leadsByStatus.find((row) => row.status === 'New')?.count || 0}</strong><span>New leads</span></div>
            <div className="stat"><strong>{data.openQuotes}</strong><span>Open quotes</span></div>
          </div>
          <div className="split">
            <article className="panel">
              <h2>Tuition pipeline</h2>
              <div className="pipeline">
                {data.pipeline.map((row) => (
                  <div className="pipe" key={row.stage}>
                    <span>{row.stage}</span>
                    <div className="bar" title={`${row.count} opportunities`}>
                      <span style={{ width: `${Math.max(4, (row.amount / max) * 100)}%` }} />
                    </div>
                    <span className="num">{formatMoney(row.amount)}</span>
                  </div>
                ))}
              </div>
            </article>
            <article className="panel">
              <h2>Leads</h2>
              <div className="pipeline">
                {data.leadsByStatus.map((row) => (
                  <div className="pipe" key={row.status}>
                    <span>{row.status}</span>
                    <div className="bar"><span style={{ width: `${(row.count / leadMax) * 100}%` }} /></div>
                    <span className="num">{row.count}</span>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </>
      )}
    </section>
  );
}
