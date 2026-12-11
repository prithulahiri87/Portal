import { useEffect, useState } from 'react';
import { api, uploadToLake } from './api.js';

export function Banner({ message }) {
  if (!message) return null;
  return <p className="banner" role="alert">{message}</p>;
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="backdrop" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Documents({ relatedType, relatedId }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [classification, setClassification] = useState('brochure');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api(`/api/documents?relatedType=${relatedType}&relatedId=${relatedId}`);
    setRows(data);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [relatedType, relatedId]);

  async function onSubmit(event) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const stored = await uploadToLake(file, {
        zone: 'raw',
        sourceSystem: 'crm',
        sourceObject: relatedType,
        sourceRecordId: relatedId,
        classification,
      });
      await api('/api/documents', {
        method: 'POST',
        body: {
          relatedType,
          relatedId,
          fileName: stored.fileName,
          contentType: stored.contentType,
          lakeUri: stored.uri,
          classification,
        },
      });
      setFile(null);
      event.target.reset();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="docs">
      <h3>Unstructured files</h3>
      <p className="muted">Document uploads are disabled pending privacy validation and approval.</p>
      <Banner message={error} />
      <ul className="doc-list">
        {rows.map((row) => (
          <li key={row.id}>
            <strong>{row.fileName}</strong>
            <span>{row.classification}</span>
            <code>{row.lakeUri}</code>
          </li>
        ))}
        {rows.length === 0 && <li className="muted">No files linked yet.</li>}
      </ul>
      <form onSubmit={onSubmit} className="doc-form">
        <select value={classification} onChange={(event) => setClassification(event.target.value)}>
          {['transcript', 'brochure', 'application', 'recording', 'correspondence', 'other'].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <input type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} />
        <button type="submit" disabled={busy || !file}>{busy ? 'Sending' : 'Send to lake'}</button>
      </form>
    </section>
  );
}
