import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner } from '../components.jsx';

function cell(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleString();
  }
  return String(value);
}

export function Admin() {
  const [tables, setTables] = useState([]);
  const [selected, setSelected] = useState('');
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/admin/tables')
      .then((rows) => {
        setTables(rows);
        setSelected(rows[0]?.name || '');
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!selected) return;
    setQuery('');
    setData(null);
    api(`/api/admin/tables/${selected}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [selected]);

  function search(value) {
    setQuery(value);
    api(`/api/admin/tables/${selected}?q=${encodeURIComponent(value)}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Admin</h1>
          <p className="lede">Every CRM table in PostgreSQL. Password hashes, session tokens, and file bytes stay hidden.</p>
        </div>
      </div>
      <div className="admin-tables">
        {tables.map((table) => (
          <button
            key={table.name}
            type="button"
            className={selected === table.name ? 'on' : ''}
            onClick={() => setSelected(table.name)}
          >
            {table.label}
            <span>{table.rows}</span>
          </button>
        ))}
      </div>
      <input className="search" placeholder="Search this table" value={query} onChange={(event) => search(event.target.value)} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead>
            <tr>
              {(data?.columns || []).map((column) => <th key={column.key}>{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {(data?.rows || []).map((row, index) => (
              <tr key={index}>
                {(data?.columns || []).map((column) => <td key={column.key}>{cell(row[column.key])}</td>)}
              </tr>
            ))}
            {data && data.rows.length === 0 && (
              <tr>
                <td colSpan={data.columns.length || 1}>No rows in this table.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
