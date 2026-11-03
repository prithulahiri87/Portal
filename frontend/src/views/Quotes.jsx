import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { Banner, Documents, Field, Modal } from '../components.jsx';

export function Quotes({ meta }) {
  const [rows, setRows] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  async function load() {
    setRows(await api('/api/quotes'));
  }

  async function open(id) {
    setSelected(await api(`/api/quotes/${id}`));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    api('/api/opportunities').then(setOpportunities).catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Quotes</h1>
          <p className="lede">A priced offer for an opportunity. Line totals roll up to the quote. Scholarships use a negative price.</p>
        </div>
        <button type="button" className="primary" onClick={() => setCreating(true)}>Add</button>
      </div>
      <Banner message={error} />
      <div className="split">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Number</th><th>Name</th><th>Status</th><th className="num">Total</th><th>Edit</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={selected?.id === row.id ? 'clickable active' : 'clickable'} onClick={() => open(row.id).catch((err) => setError(err.message))}>
                  <td>{row.quoteNumber}</td>
                  <td>{row.name}<div className="muted">{row.opportunityName}</div></td>
                  <td><span className="pill">{row.status}</span></td>
                  <td className="num">{formatMoney(row.total)}</td>
                  <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); open(row.id).catch((err) => setError(err.message)); }}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <article className="panel">
          {!selected && <p className="muted">Select a quote to edit line items.</p>}
          {selected && (
            <QuoteDetail
              meta={meta}
              quote={selected}
              onChange={setSelected}
              onError={setError}
              onReload={async () => { await load(); await open(selected.id); }}
            />
          )}
        </article>
      </div>
      {creating && (
        <NewQuote
          opportunities={opportunities}
          onClose={() => setCreating(false)}
          onError={setError}
          onCreated={async (quote) => { setCreating(false); await load(); setSelected(quote); }}
        />
      )}
    </section>
  );
}

function QuoteDetail({ meta, quote, onChange, onError, onReload }) {
  const [line, setLine] = useState({ productName: '', description: '', quantity: 1, unitPrice: 0, discountPercent: 0 });

  async function saveStatus(status) {
    try {
      onChange(await api(`/api/quotes/${quote.id}`, { method: 'PATCH', body: { status } }));
      await onReload();
    } catch (err) { onError(err.message); }
  }

  function editLine(item) {
    setLine({
      id: item.id,
      productName: item.productName,
      description: item.description || '',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountPercent: item.discountPercent || 0,
    });
  }

  async function addLine(event) {
    event.preventDefault();
    try {
      const body = { ...line, quantity: Number(line.quantity), unitPrice: Number(line.unitPrice), discountPercent: Number(line.discountPercent) };
      const next = line.id
        ? await api(`/api/quotes/${quote.id}/line-items/${line.id}`, { method: 'PATCH', body })
        : await api(`/api/quotes/${quote.id}/line-items`, { method: 'POST', body });
      onChange(next);
      setLine({ productName: '', description: '', quantity: 1, unitPrice: 0, discountPercent: 0 });
      await onReload();
    } catch (err) { onError(err.message); }
  }

  async function removeLine(lineId) {
    try {
      onChange(await api(`/api/quotes/${quote.id}/line-items/${lineId}`, { method: 'DELETE' }));
      await onReload();
    } catch (err) { onError(err.message); }
  }

  return (
    <div>
      <h2>{quote.quoteNumber}</h2>
      <p className="muted">{quote.name} · {quote.opportunityName}</p>
      <Field label="Status">
        <select value={quote.status} onChange={(event) => saveStatus(event.target.value)}>
          {meta.quoteStatuses.map((item) => <option key={item}>{item}</option>)}
        </select>
      </Field>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table>
          <thead><tr><th>Product</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Total</th><th>Edit</th></tr></thead>
          <tbody>
            {quote.lineItems.map((item) => (
              <tr key={item.id}>
                <td>{item.productName}<div className="muted">{item.description}</div></td>
                <td className="num">{item.quantity}</td>
                <td className="num">{formatMoney(item.unitPrice)}</td>
                <td className="num">{formatMoney(item.lineTotal)}</td>
                <td>
                  <button type="button" className="ghost" onClick={() => editLine(item)}>Edit</button>
                  <button type="button" className="ghost" onClick={() => removeLine(item.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="totals">
        <span>Subtotal {formatMoney(quote.subtotal)}</span>
        <strong>Total {formatMoney(quote.total)}</strong>
      </div>
      <form onSubmit={addLine} className="form-grid" style={{ marginTop: 12 }}>
        <Field label="Product"><input value={line.productName} onChange={(e) => setLine({ ...line, productName: e.target.value })} required /></Field>
        <Field label="Description"><input value={line.description} onChange={(e) => setLine({ ...line, description: e.target.value })} /></Field>
        <Field label="Quantity"><input type="number" min="0.01" step="0.01" value={line.quantity} onChange={(e) => setLine({ ...line, quantity: e.target.value })} /></Field>
        <Field label="Unit price"><input type="number" step="0.01" value={line.unitPrice} onChange={(e) => setLine({ ...line, unitPrice: e.target.value })} /></Field>
        <Field label="Discount %"><input type="number" min="0" max="100" step="0.01" value={line.discountPercent} onChange={(e) => setLine({ ...line, discountPercent: e.target.value })} /></Field>
        <div className="actions"><button className="primary" type="submit">{line.id ? 'Save line' : 'Add'}</button></div>
      </form>
      <Documents relatedType="Quote" relatedId={quote.id} />
    </div>
  );
}

function NewQuote({ opportunities, onClose, onCreated, onError }) {
  const [name, setName] = useState('');
  const [opportunityId, setOpportunityId] = useState(opportunities[0]?.id || '');
  const [expirationDate, setExpirationDate] = useState('');

  async function save(event) {
    event.preventDefault();
    try {
      const quote = await api('/api/quotes', { method: 'POST', body: { name, opportunityId, expirationDate: expirationDate || null, lineItems: [] } });
      await onCreated(quote);
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title="New quote" onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label="Opportunity">
            <select value={opportunityId} onChange={(e) => setOpportunityId(e.target.value)}>
              {opportunities.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label="Expires"><input type="date" value={expirationDate} onChange={(e) => setExpirationDate(e.target.value)} /></Field>
        </div>
        <div className="actions"><button className="primary" type="submit">Create</button></div>
      </form>
    </Modal>
  );
}
