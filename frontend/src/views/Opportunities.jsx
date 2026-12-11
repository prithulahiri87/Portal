import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { Banner, Documents, Field, Modal } from '../components.jsx';

export function Opportunities({ meta }) {
  const [rows, setRows] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setRows(await api(`/api/opportunities?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    load('').catch((err) => setError(err.message));
    api('/api/accounts').then(setAccounts).catch((err) => setError(err.message));
    api('/api/contacts').then(setContacts).catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Opportunities</h1>
          <p className="lede">An enrollment or partnership moving toward a decision. Amount is expected tuition.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({
          accountId: accounts[0]?.id || '', primaryContactId: '', name: '', stage: 'Inquiry',
          programName: '', amount: 0, closeDate: '', leadSource: 'Web', description: '',
        })}>Add</button>
      </div>
      <input className="search" placeholder="Search program or account" value={query} onChange={(event) => {
        setQuery(event.target.value);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead><tr><th>Name</th><th>Account</th><th>Stage</th><th>Close</th><th className="num">Amount</th><th>Edit</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={() => setEditing(row)}>
                <td>{row.name}<div className="muted">{row.programName}</div></td>
                <td>{row.accountName}</td>
                <td><span className="pill">{row.stage}</span></td>
                <td>{row.closeDate || '—'}</td>
                <td className="num">{formatMoney(row.amount)}</td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setEditing(row); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <OpportunityForm
          meta={meta}
          accounts={accounts}
          contacts={contacts}
          initial={editing}
          onClose={() => setEditing(null)}
          onError={setError}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </section>
  );
}

function OpportunityForm({ meta, accounts, contacts, initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState({ ...initial, primaryContactId: initial.primaryContactId || '' });
  const isNew = !initial.id;
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  const people = contacts.filter((contact) => contact.accountId === form.accountId);

  async function save(event) {
    event.preventDefault();
    try {
      await api(isNew ? '/api/opportunities' : `/api/opportunities/${initial.id}`, {
        method: isNew ? 'POST' : 'PATCH',
        body: { ...form, primaryContactId: form.primaryContactId || null, amount: Number(form.amount) },
      });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  async function remove() {
    if (!confirm('Delete this opportunity?')) return;
    try {
      await api(`/api/opportunities/${initial.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title={isNew ? 'New opportunity' : form.name} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Name"><input value={form.name} onChange={(e) => set('name', e.target.value)} required /></Field>
          <Field label="Program"><input value={form.programName || ''} onChange={(e) => set('programName', e.target.value)} /></Field>
          <Field label="Account">
            <select value={form.accountId} onChange={(e) => setForm((current) => ({ ...current, accountId: e.target.value, primaryContactId: '' }))}>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </Field>
          <Field label="Primary contact">
            <select value={form.primaryContactId || ''} onChange={(e) => set('primaryContactId', e.target.value)}>
              <option value="">None</option>
              {people.map((contact) => <option key={contact.id} value={contact.id}>{contact.firstName} {contact.lastName}</option>)}
            </select>
          </Field>
          <Field label="Stage">
            <select value={form.stage} onChange={(e) => set('stage', e.target.value)}>
              {meta.stages.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Source">
            <select value={form.leadSource || ''} onChange={(e) => set('leadSource', e.target.value)}>
              <option value="">None</option>
              {meta.leadSources.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Expected tuition"><input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => set('amount', e.target.value)} /></Field>
          <Field label="Close date"><input type="date" value={form.closeDate || ''} onChange={(e) => set('closeDate', e.target.value)} /></Field>
          <Field label="Description"><textarea value={form.description || ''} onChange={(e) => set('description', e.target.value)} /></Field>
        </div>
        <div className="actions">
          {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
          <button className="primary" type="submit">Save</button>
        </div>
      </form>
      {!isNew && <Documents relatedType="Opportunity" relatedId={initial.id} />}
    </Modal>
  );
}
