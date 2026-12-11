import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Documents, Field, Modal } from '../components.jsx';

const EMPTY = {
  name: '', accountType: 'School', website: '', phone: '', billingCity: '',
  billingState: '', billingCountry: '', annualEnrollment: '', status: 'Active', description: '',
};

export function Accounts({ meta }) {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setRows(await api(`/api/accounts?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => { load('').catch((err) => setError(err.message)); }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Accounts</h1>
          <p className="lede">Schools, districts, universities, companies, and families.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({ ...EMPTY })}>Add</button>
      </div>
      <input className="search" placeholder="Search name or city" value={query} onChange={(event) => {
        setQuery(event.target.value);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>City</th><th>Enrollment</th><th>Status</th><th>Edit</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={() => setEditing(row)}>
                <td>{row.name}</td>
                <td>{row.accountType}</td>
                <td>{[row.billingCity, row.billingState].filter(Boolean).join(', ')}</td>
                <td>{row.annualEnrollment ?? '—'}</td>
                <td><span className="pill">{row.status}</span></td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setEditing(row); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <AccountForm meta={meta} initial={editing} onClose={() => setEditing(null)} onError={setError} onSaved={async () => { setEditing(null); await load(); }} />
      )}
    </section>
  );
}

function AccountForm({ meta, initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState(initial);
  const isNew = !initial.id;
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function save(event) {
    event.preventDefault();
    try {
      await api(isNew ? '/api/accounts' : `/api/accounts/${initial.id}`, { method: isNew ? 'POST' : 'PATCH', body: form });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  async function remove() {
    if (!confirm('Delete this account?')) return;
    try {
      await api(`/api/accounts/${initial.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title={isNew ? 'New account' : form.name} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Name"><input value={form.name} onChange={(e) => set('name', e.target.value)} required /></Field>
          <Field label="Type">
            <select value={form.accountType} onChange={(e) => set('accountType', e.target.value)}>
              {meta.accountTypes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Website"><input value={form.website || ''} onChange={(e) => set('website', e.target.value)} /></Field>
          <Field label="Phone"><input value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="City"><input value={form.billingCity || ''} onChange={(e) => set('billingCity', e.target.value)} /></Field>
          <Field label="State"><input value={form.billingState || ''} onChange={(e) => set('billingState', e.target.value)} /></Field>
          <Field label="Country"><input value={form.billingCountry || ''} onChange={(e) => set('billingCountry', e.target.value)} /></Field>
          <Field label="Annual enrollment"><input type="number" min="0" value={form.annualEnrollment ?? ''} onChange={(e) => set('annualEnrollment', e.target.value)} /></Field>
          <Field label="Status">
            <select value={form.status} onChange={(e) => set('status', e.target.value)}>
              {meta.accountStatuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Description"><textarea value={form.description || ''} onChange={(e) => set('description', e.target.value)} /></Field>
        </div>
        <div className="actions">
          {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
          <button className="primary" type="submit">Save</button>
        </div>
      </form>
      {!isNew && <Documents relatedType="Account" relatedId={initial.id} />}
    </Modal>
  );
}
