import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Documents, Field, Modal } from '../components.jsx';

const EMPTY = {
  firstName: '', lastName: '', email: '', phone: '', organization: '',
  programInterest: '', leadSource: 'Web', status: 'New', rating: 'Warm', notes: '',
};

export function Leads({ meta }) {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [converting, setConverting] = useState(null);
  const [accounts, setAccounts] = useState([]);

  async function load(q = query) {
    const data = await api(`/api/leads?q=${encodeURIComponent(q)}`);
    setRows(data);
  }

  useEffect(() => {
    load('').catch((err) => setError(err.message));
    api('/api/accounts').then(setAccounts).catch(() => {});
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Leads</h1>
          <p className="lede">People who have inquired and are not yet an account.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({ ...EMPTY })}>Add</button>
      </div>
      <input className="search" placeholder="Search name, school, or program" value={query} onChange={(event) => {
        setQuery(event.target.value);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead>
            <tr><th>Name</th><th>Program</th><th>Source</th><th>Status</th><th>Rating</th><th>Edit</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={() => setEditing(row)}>
                <td>{row.firstName} {row.lastName}<div className="muted">{row.organization}</div></td>
                <td>{row.programInterest}</td>
                <td>{row.leadSource}</td>
                <td><span className="pill">{row.status}</span></td>
                <td>{row.rating}</td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setEditing(row); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <LeadForm
          meta={meta}
          initial={editing}
          accounts={accounts}
          onClose={() => setEditing(null)}
          onConvert={() => setConverting(editing)}
          onSaved={async () => { setEditing(null); await load(); }}
          onError={setError}
        />
      )}
      {converting && (
        <ConvertForm
          meta={meta}
          lead={converting}
          accounts={accounts}
          onClose={() => setConverting(null)}
          onSaved={async () => { setConverting(null); setEditing(null); await load(); }}
          onError={setError}
        />
      )}
    </section>
  );
}

function LeadForm({ meta, initial, onClose, onSaved, onConvert, onError }) {
  const [form, setForm] = useState(initial);
  const isNew = !initial.id;
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function save(event) {
    event.preventDefault();
    try {
      await api(isNew ? '/api/leads' : `/api/leads/${initial.id}`, {
        method: isNew ? 'POST' : 'PATCH',
        body: form,
      });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  async function remove() {
    if (!confirm('Delete this lead?')) return;
    try {
      await api(`/api/leads/${initial.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title={isNew ? 'New lead' : `${form.firstName} ${form.lastName}`} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="First name"><input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} required /></Field>
          <Field label="Last name"><input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} required /></Field>
          <Field label="Email"><input value={form.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Phone"><input value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Organization"><input value={form.organization || ''} onChange={(e) => set('organization', e.target.value)} /></Field>
          <Field label="Program interest"><input value={form.programInterest || ''} onChange={(e) => set('programInterest', e.target.value)} /></Field>
          <Field label="Source">
            <select value={form.leadSource} onChange={(e) => set('leadSource', e.target.value)}>
              {meta.leadSources.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Rating">
            <select value={form.rating} onChange={(e) => set('rating', e.target.value)}>
              {meta.ratings.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          {form.status !== 'Converted' && (
            <Field label="Status">
              <select value={form.status} onChange={(e) => set('status', e.target.value)}>
                {meta.leadStatuses.filter((item) => item !== 'Converted').map((item) => <option key={item}>{item}</option>)}
              </select>
            </Field>
          )}
          <Field label="Notes" ><textarea className="wide" value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>
        <div className="actions">
          {!isNew && form.status !== 'Converted' && <button type="button" className="ghost" onClick={onConvert}>Convert</button>}
          {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
          <button type="submit" className="primary">Save</button>
        </div>
      </form>
      {!isNew && <Documents relatedType="Lead" relatedId={initial.id} />}
    </Modal>
  );
}

function ConvertForm({ meta, lead, accounts, onClose, onSaved, onError }) {
  const [createAccount, setCreateAccount] = useState(true);
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [accountName, setAccountName] = useState(lead.organization || `${lead.firstName} ${lead.lastName}`);
  const [accountType, setAccountType] = useState('Family');
  const [opportunityName, setOpportunityName] = useState(`${lead.firstName} ${lead.lastName} enrollment`);
  const [programName, setProgramName] = useState(lead.programInterest || '');
  const [amount, setAmount] = useState('0');
  const [closeDate, setCloseDate] = useState('');
  const [stage, setStage] = useState('Inquiry');

  async function submit(event) {
    event.preventDefault();
    try {
      await api(`/api/leads/${lead.id}/convert`, {
        method: 'POST',
        body: {
          createAccount,
          accountId: createAccount ? undefined : accountId,
          accountName,
          accountType,
          opportunityName,
          programName,
          amount: Number(amount),
          closeDate: closeDate || null,
          stage,
        },
      });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title="Convert lead" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="check wide"><input type="checkbox" checked={createAccount} onChange={(e) => setCreateAccount(e.target.checked)} /> Create a new account</label>
          {createAccount ? (
            <>
              <Field label="Account name"><input value={accountName} onChange={(e) => setAccountName(e.target.value)} required /></Field>
              <Field label="Account type">
                <select value={accountType} onChange={(e) => setAccountType(e.target.value)}>
                  {meta.accountTypes.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
            </>
          ) : (
            <Field label="Existing account">
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Opportunity"><input value={opportunityName} onChange={(e) => setOpportunityName(e.target.value)} required /></Field>
          <Field label="Program"><input value={programName} onChange={(e) => setProgramName(e.target.value)} /></Field>
          <Field label="Expected tuition"><input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Close date"><input type="date" value={closeDate} onChange={(e) => setCloseDate(e.target.value)} /></Field>
          <Field label="Stage">
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              {meta.stages.filter((item) => item !== 'Lost').map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
        </div>
        <div className="actions"><button className="primary" type="submit">Convert</button></div>
      </form>
    </Modal>
  );
}
