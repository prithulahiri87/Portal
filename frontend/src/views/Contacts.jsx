import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Documents, Field, Modal } from '../components.jsx';

export function Contacts({ meta }) {
  const [rows, setRows] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setRows(await api(`/api/contacts?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    load('').catch((err) => setError(err.message));
    api('/api/accounts').then(setAccounts).catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Contacts</h1>
          <p className="lede">Students, parents, counselors, and the people who sign.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({
          accountId: accounts[0]?.id || '', firstName: '', lastName: '', email: '', phone: '', title: '', role: 'Student', isPrimary: false,
        })}>Add</button>
      </div>
      <input className="search" placeholder="Search name, email, or account" value={query} onChange={(event) => {
        setQuery(event.target.value);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead><tr><th>Name</th><th>Account</th><th>Role</th><th>Email</th><th>Primary</th><th>Edit</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={() => setEditing(row)}>
                <td>{row.firstName} {row.lastName}<div className="muted">{row.title}</div></td>
                <td>{row.accountName}</td>
                <td>{row.role}</td>
                <td>{row.email}</td>
                <td>{row.isPrimary ? 'Yes' : ''}</td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setEditing(row); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <ContactForm meta={meta} accounts={accounts} initial={editing} onClose={() => setEditing(null)} onError={setError} onSaved={async () => { setEditing(null); await load(); }} />
      )}
    </section>
  );
}

function ContactForm({ meta, accounts, initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState(initial);
  const isNew = !initial.id;
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function save(event) {
    event.preventDefault();
    try {
      await api(isNew ? '/api/contacts' : `/api/contacts/${initial.id}`, { method: isNew ? 'POST' : 'PATCH', body: form });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  async function remove() {
    if (!confirm('Delete this contact?')) return;
    try {
      await api(`/api/contacts/${initial.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title={isNew ? 'New contact' : `${form.firstName} ${form.lastName}`} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Account">
            <select value={form.accountId} onChange={(e) => set('accountId', e.target.value)} required>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </Field>
          <Field label="Role">
            <select value={form.role} onChange={(e) => set('role', e.target.value)}>
              {meta.contactRoles.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="First name"><input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} required /></Field>
          <Field label="Last name"><input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} required /></Field>
          <Field label="Email"><input value={form.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Phone"><input value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Title"><input value={form.title || ''} onChange={(e) => set('title', e.target.value)} /></Field>
          <label className="check"><input type="checkbox" checked={Boolean(form.isPrimary)} onChange={(e) => set('isPrimary', e.target.checked)} /> Primary contact</label>
        </div>
        <div className="actions">
          {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
          <button className="primary" type="submit">Save</button>
        </div>
      </form>
      {!isNew && <Documents relatedType="Contact" relatedId={initial.id} />}
    </Modal>
  );
}
