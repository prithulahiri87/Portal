import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Documents, Field, Modal } from '../components.jsx';

export function Students({ meta }) {
  const [rows, setRows] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setRows(await api(`/api/students?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    load('').catch((err) => setError(err.message));
    api('/api/accounts').then(setAccounts).catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Students</h1>
          <p className="lede">Learners on an account, including people who register on the public home page. This list is loaded from PostgreSQL.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({
          accountId: accounts[0]?.id || '',
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          programName: '',
          gradeLevel: '',
          enrollmentStatus: 'Applicant',
          studentNumber: '',
          startDate: '',
        })}>Add</button>
      </div>
      <input className="search" placeholder="Search name, number, or account" value={query} onChange={(event) => {
        setQuery(event.target.value);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead><tr><th>Student</th><th>Account</th><th>Program</th><th>Status</th><th>Number</th><th>Edit</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={() => setEditing(row)}>
                <td>{row.firstName} {row.lastName}<div className="muted">{row.gradeLevel}</div></td>
                <td>{row.accountName}</td>
                <td>{row.programName}</td>
                <td><span className="pill">{row.enrollmentStatus}</span></td>
                <td>{row.studentNumber}</td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setEditing(row); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <StudentForm
          meta={meta}
          accounts={accounts}
          initial={editing}
          onClose={() => setEditing(null)}
          onError={setError}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </section>
  );
}

function StudentForm({ meta, accounts, initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState(initial);
  const isNew = !initial.id;
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function save(event) {
    event.preventDefault();
    try {
      await api(isNew ? '/api/students' : `/api/students/${initial.id}`, { method: isNew ? 'POST' : 'PATCH', body: form });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  async function remove() {
    if (!confirm('Delete this student?')) return;
    try {
      await api(`/api/students/${initial.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title={isNew ? 'New student' : `${form.firstName} ${form.lastName}`} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Account">
            <select value={form.accountId} onChange={(e) => set('accountId', e.target.value)} required>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={form.enrollmentStatus} onChange={(e) => set('enrollmentStatus', e.target.value)}>
              {meta.enrollmentStatuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="First name"><input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} required /></Field>
          <Field label="Last name"><input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} required /></Field>
          <Field label="Email"><input value={form.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Phone"><input value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Program"><input value={form.programName || ''} onChange={(e) => set('programName', e.target.value)} /></Field>
          <Field label="Grade"><input value={form.gradeLevel || ''} onChange={(e) => set('gradeLevel', e.target.value)} /></Field>
          <Field label="Student number"><input value={form.studentNumber} onChange={(e) => set('studentNumber', e.target.value)} required /></Field>
          <Field label="Start date"><input type="date" value={form.startDate || ''} onChange={(e) => set('startDate', e.target.value)} /></Field>
        </div>
        <div className="actions">
          {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
          <button className="primary" type="submit">Save</button>
        </div>
      </form>
      {!isNew && <Documents relatedType="Student" relatedId={initial.id} />}
    </Modal>
  );
}
