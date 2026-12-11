import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Field, Modal } from '../components.jsx';

export function Assignments() {
  const [data, setData] = useState({ templates: [], progress: [], enrollments: [] });
  const [error, setError] = useState('');
  const [weeks, setWeeks] = useState({});
  const [editing, setEditing] = useState(null);

  async function load() {
    const next = await api('/api/assignments');
    setData(next);
    setWeeks(Object.fromEntries(next.enrollments.map((row) => [row.id, row.weeksCompleted])));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function saveWeeks(enrollment) {
    setError('');
    try {
      await api(`/api/assignments/enrollments/${enrollment.id}/progress`, {
        method: 'PATCH',
        body: { weeksCompleted: Number(weeks[enrollment.id]) },
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Assignments</h1>
          <p className="lede">Each course has an assignment after every 3 weeks and one more when the course is finished. Progress is stored per student.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({ courseId: '', title: '', kind: 'interval', afterWeek: 3 })}>Add</button>
      </div>
      <Banner message={error} />
      <div className="table-wrap">
        <h2>Course assignments</h2>
        <table>
          <thead>
            <tr><th>Course</th><th>When</th><th>Title</th><th>Questions</th><th>Edit</th></tr>
          </thead>
          <tbody>
            {data.templates.map((row) => (
              <tr key={row.id}>
                <td>{row.courseTitle}</td>
                <td>{row.kind === 'completion' ? `Course completion · week ${row.afterWeek}` : `After week ${row.afterWeek}`}</td>
                <td>{row.title}</td>
                <td>{row.questionCount}</td>
                <td><button type="button" className="ghost" onClick={() => setEditing(row)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap" style={{ marginTop: 16 }}>
        <h2>Student week progress</h2>
        <table>
          <thead>
            <tr><th>Student</th><th>Course</th><th>Weeks completed</th><th>Course length</th><th>Status</th><th>Edit</th></tr>
          </thead>
          <tbody>
            {data.enrollments.map((row) => (
              <tr key={row.id}>
                <td>{row.studentName}<div className="muted">{row.studentNumber}</div></td>
                <td>{row.courseTitle}</td>
                <td>
                  <input type="number" min="0" max={row.durationWeeks || 1000} value={weeks[row.id] ?? 0} onChange={(event) => setWeeks((current) => ({ ...current, [row.id]: event.target.value }))} />
                </td>
                <td>{row.durationWeeks || '—'}</td>
                <td><span className="pill">{row.status}</span></td>
                <td><button type="button" className="primary" onClick={() => saveWeeks(row)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap" style={{ marginTop: 16 }}>
        <h2>Student assignment progress</h2>
        <table>
          <thead>
            <tr><th>Student</th><th>Course</th><th>Assignment</th><th>Status</th><th>Question and answer</th><th>Edit</th></tr>
          </thead>
          <tbody>
            {data.progress.length === 0 && (
              <tr><td colSpan={6}>No assignment has been given yet. Save a student’s completed weeks to issue the next one.</td></tr>
            )}
            {data.progress.map((row) => (
              <tr key={row.id}>
                <td>{row.studentName}<div className="muted">{row.studentNumber}</div></td>
                <td>{row.courseTitle}</td>
                <td>{row.assignmentTitle}<div className="muted">{row.kind === 'completion' ? 'Course completion' : `After week ${row.afterWeek}`}</div></td>
                <td><span className="pill">{row.status}</span></td>
                <td>
                  {(row.answers || []).map((answer, index) => (
                    <p key={index}><strong>{answer.question}</strong> {answer.answer}</p>
                  ))}
                </td>
                <td><button type="button" className="ghost" onClick={() => setEditing({ ...row, studentWork: true })}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <AssignmentForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
          onError={setError}
        />
      )}
    </section>
  );
}

function AssignmentForm({ initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState({
    courseId: initial.courseId || '',
    title: initial.title || '',
    kind: initial.kind || 'interval',
    afterWeek: initial.afterWeek || 3,
    status: initial.status || 'Assigned',
  });
  const [busy, setBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    onError('');
    try {
      if (initial.studentWork) {
        await api(`/api/records/student-work/${initial.id}`, { method: 'PATCH', body: { status: form.status } });
      } else {
        await api(initial.id ? `/api/assignments/${initial.id}` : '/api/assignments', {
          method: initial.id ? 'PATCH' : 'POST',
          body: { ...form, afterWeek: Number(form.afterWeek) },
        });
      }
      await onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={initial.studentWork ? 'Edit student work' : initial.id ? 'Edit assignment' : 'Add assignment'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          {initial.studentWork ? (
            <Field label="Status">
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                <option>Assigned</option>
                <option>Submitted</option>
              </select>
            </Field>
          ) : (
            <>
              {!initial.id && <Field label="Course id"><input value={form.courseId} required onChange={(event) => setForm({ ...form, courseId: event.target.value })} /></Field>}
              <Field label="Title"><input value={form.title} required onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field>
              <Field label="Kind">
                <select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
                  <option value="interval">After a week</option>
                  <option value="completion">Course completion</option>
                </select>
              </Field>
              <Field label="After week"><input type="number" min="1" value={form.afterWeek} onChange={(event) => setForm({ ...form, afterWeek: event.target.value })} /></Field>
            </>
          )}
        </div>
        <div className="actions"><button className="primary" type="submit" disabled={busy}>Save</button></div>
      </form>
    </Modal>
  );
}
