import { useEffect, useState } from 'react';
import { api, uploadToLake } from '../api.js';
import { Banner, Field, Modal } from '../components.jsx';
import { formatInr } from '../portal/content.jsx';

export function Courses() {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setRows(await api(`/api/catalog/course-catalog?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    load('').catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Courses</h1>
          <p className="lede">Rows from the PostgreSQL view <code>course_catalog</code>, which reads the <code>courses</code> table.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({ title: '', summary: '', priceInr: 0, categorySlug: '' })}>Add</button>
      </div>
      <input className="search" placeholder="Search title, slug, or category" value={query} onChange={(event) => {
        setQuery(event.target.value);
        setSelected(null);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Weeks</th>
              <th>Lessons</th>
              <th>Weeks stored</th>
              <th>Published</th>
              <th className="num">Price</th>
              <th>Edit</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className={selected?.id === row.id ? 'clickable active' : 'clickable'} onClick={() => setSelected(row)}>
                <td>{row.title}<div className="muted">{row.slug}</div></td>
                <td>{row.categorySlug || '—'}</td>
                <td>{row.durationWeeks ?? '—'}</td>
                <td>{row.lessonCount}</td>
                <td>{row.moduleCount ?? '—'}</td>
                <td><span className="pill">{row.published ? 'Published' : 'Draft'}</span></td>
                <td className="num">{formatInr(row.priceInr)}</td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); setEditing(row); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <article className="panel" style={{ marginTop: 16 }}>
          <h2>{selected.title}</h2>
          <p className="lede">{selected.summary}</p>
          <p className="muted">
            {selected.learnerLabel || 'Learners'} · {selected.studyHours ?? '—'} hours · rating {selected.rating}
          </p>
          <CourseModules courseId={selected.id} onError={setError} />
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                const url = new URL('http://127.0.0.1:8000/');
                url.searchParams.set('course_id', selected.id);
                url.searchParams.set('course', selected.title);
                url.searchParams.set('slug', selected.slug);
                window.location.assign(url.toString());
              }}
            >
              Open course assistant
            </button>
          </div>
        </article>
      )}
      {editing && (
        <CourseForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); setSelected(null); await load(); }}
          onError={setError}
        />
      )}
    </section>
  );
}

function CourseForm({ initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState({
    title: initial.title || '',
    summary: initial.summary || '',
    priceInr: initial.priceInr ?? 0,
    categorySlug: initial.categorySlug || '',
  });
  const [busy, setBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    onError('');
    try {
      await api(initial.id ? `/api/catalog/courses/${initial.id}` : '/api/catalog/courses', {
        method: initial.id ? 'PATCH' : 'POST',
        body: { ...form, priceInr: Number(form.priceInr) },
      });
      await onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={initial.id ? 'Edit course' : 'Add course'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Title"><input value={form.title} required onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field>
          <Field label="Summary"><textarea value={form.summary} required onChange={(event) => setForm({ ...form, summary: event.target.value })} /></Field>
          <Field label="Price (INR)"><input type="number" min="0" step="0.01" value={form.priceInr} onChange={(event) => setForm({ ...form, priceInr: event.target.value })} /></Field>
          <Field label="Category"><input value={form.categorySlug} onChange={(event) => setForm({ ...form, categorySlug: event.target.value })} /></Field>
        </div>
        <div className="actions"><button className="primary" type="submit" disabled={busy}>Save</button></div>
      </form>
    </Modal>
  );
}

function CourseModules({ courseId, onError }) {
  const [modules, setModules] = useState([]);
  const [busyId, setBusyId] = useState('');

  async function load() {
    setModules(await api(`/api/catalog/courses/${courseId}/modules`));
  }

  useEffect(() => {
    load().catch((err) => onError(err.message));
  }, [courseId]);

  async function saveDetails(module, details) {
    onError('');
    try {
      await api(`/api/catalog/modules/${module.id}`, { method: 'PATCH', body: { details } });
      await load();
    } catch (err) {
      onError(err.message);
    }
  }

  async function addFile(module, file) {
    if (!file) return;
    setBusyId(module.id);
    onError('');
    try {
      const stored = await uploadToLake(file, {
        zone: 'raw',
        sourceSystem: 'crm',
        sourceObject: 'CourseModule',
        sourceRecordId: module.id,
        classification: 'other',
      });
      await api(`/api/catalog/modules/${module.id}/files`, {
        method: 'POST',
        body: { fileName: stored.fileName, contentType: stored.contentType, lakeUri: stored.uri },
      });
      await load();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="table-wrap" style={{ marginTop: 16 }}>
      <h3>Week modules</h3>
      <p className="muted">Document uploads are disabled pending privacy validation and approval.</p>
      <table>
        <thead>
          <tr><th>Week</th><th>Title</th><th>Details</th><th>Files</th></tr>
        </thead>
        <tbody>
          {modules.map((module) => (
            <tr key={module.id}>
              <td>{module.weekNumber}</td>
              <td>{module.title}</td>
              <td>
                <textarea defaultValue={module.details} rows={3} onBlur={(event) => {
                  if (event.target.value !== module.details) saveDetails(module, event.target.value);
                }} />
              </td>
              <td>
                {(module.files || []).map((file) => <div key={file.id}>{file.fileName}</div>)}
                <input type="file" disabled={busyId === module.id} onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  addFile(module, file);
                }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
