import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Field, Modal } from '../components.jsx';

const LONG = new Set(['body', 'details', 'topics', 'outcome', 'activity', 'summary', 'goal', 'question', 'answer', 'description', 'final_project']);

function cell(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleString();
  }
  return String(value);
}

function formValue(field, value) {
  if (value === null || value === undefined) return '';
  if (field.name === 'expires_at') {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }
  return String(value);
}

function RecordForm({ table, fields, rowId, onClose, onSaved, onError }) {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!rowId) {
      setForm(Object.fromEntries(fields.map((field) => [field.name, ''])));
      return;
    }
    api(`/api/records/${table}/${rowId}`)
      .then((data) => {
        setForm(Object.fromEntries(fields.map((field) => [field.name, formValue(field, data.values[field.name])])));
      })
      .catch((err) => onError(err.message));
  }, [table, rowId, fields, onError]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    onError('');
    try {
      await api(rowId ? `/api/records/${table}/${rowId}` : `/api/records/${table}`, {
        method: rowId ? 'PATCH' : 'POST',
        body: form,
      });
      onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!form) return null;

  return (
    <Modal title={rowId ? 'Edit record' : 'Add record'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          {fields.map((field) => (
            <Field key={field.name} label={field.label}>
              {LONG.has(field.name) ? (
                <textarea
                  value={form[field.name]}
                  required={field.required}
                  onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                />
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : field.name === 'expires_at' ? 'datetime-local' : 'text'}
                  value={form[field.name]}
                  required={field.required}
                  step={field.type === 'number' ? 'any' : undefined}
                  onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
        <div className="actions">
          <button className="primary" type="submit" disabled={busy}>{busy ? 'Saving' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function Records({ table }) {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setData(await api(`/api/records/${table}?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    setQuery('');
    setError('');
    setData(null);
    setEditing(null);
    api(`/api/records/${table}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [table]);

  const columnCount = (data?.columns.length || 0) + 1;

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>{data?.label || 'Records'}</h1>
          <p className="lede">{data?.note || 'Rows stored in PostgreSQL.'}</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing('new')}>Add</button>
      </div>
      <input
        className="search"
        placeholder="Search this table"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          load(event.target.value).catch((err) => setError(err.message));
        }}
      />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead>
            <tr>
              {(data?.columns || []).map((column) => <th key={column.key}>{column.label}</th>)}
              <th>Edit</th>
            </tr>
          </thead>
          <tbody>
            {(data?.rows || []).map((row) => (
              <tr key={row.id}>
                {(data?.columns || []).map((column) => <td key={column.key}>{cell(row[column.key])}</td>)}
                <td>
                  <button type="button" className="ghost" onClick={() => setEditing(row.id)}>Edit</button>
                </td>
              </tr>
            ))}
            {data && data.rows.length === 0 && (
              <tr>
                <td colSpan={columnCount}>No rows in this table.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editing && data?.fields && (
        <RecordForm
          table={table}
          fields={data.fields}
          rowId={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
          onError={setError}
        />
      )}
    </section>
  );
}
