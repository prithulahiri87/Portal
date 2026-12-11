import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner, Field, Modal } from '../components.jsx';

export function Teachers() {
  const [rows, setRows] = useState([]);
  const [courses, setCourses] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  async function load(q = query) {
    setRows(await api(`/api/teachers?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    load('').catch((err) => setError(err.message));
    api('/api/catalog/course-catalog').then(setCourses).catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <div className="toolbar">
        <div>
          <h1>Teachers</h1>
          <p className="lede">Each active teacher belongs to one course. Enrolling a student in that course assigns this teacher.</p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing({
          courseId: courses[0]?.id || '',
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          teacherNumber: '',
          status: 'Active',
          students: [],
        })}>Add</button>
      </div>
      <input className="search" placeholder="Search name, number, or course" value={query} onChange={(event) => {
        setQuery(event.target.value);
        load(event.target.value).catch((err) => setError(err.message));
      }} />
      <Banner message={error} />
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead>
            <tr><th>Teacher</th><th>Course</th><th>Email</th><th>Status</th><th>Students</th><th>Number</th><th>Edit</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={() => api(`/api/teachers/${row.id}`).then(setEditing).catch((err) => setError(err.message))}>
                <td>{row.firstName} {row.lastName}</td>
                <td>{row.courseTitle}</td>
                <td>{row.email || '—'}</td>
                <td><span className="pill">{row.status}</span></td>
                <td>{row.studentCount}</td>
                <td>{row.teacherNumber}</td>
                <td><button type="button" className="ghost" onClick={(event) => { event.stopPropagation(); api(`/api/teachers/${row.id}`).then(setEditing).catch((err) => setError(err.message)); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <TeacherForm
          courses={courses}
          initial={editing}
          onClose={() => setEditing(null)}
          onError={setError}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </section>
  );
}

function TeacherForm({ courses, initial, onClose, onSaved, onError }) {
  const [form, setForm] = useState(initial);
  const isNew = !initial.id;
  function set(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function save(event) {
    event.preventDefault();
    try {
      await api(isNew ? '/api/teachers' : `/api/teachers/${initial.id}`, { method: isNew ? 'POST' : 'PATCH', body: form });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  async function remove() {
    if (!confirm('Delete this teacher? Enrolled students keep the course, and the teacher link is cleared.')) return;
    try {
      await api(`/api/teachers/${initial.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (err) { onError(err.message); }
  }

  return (
    <Modal title={isNew ? 'New teacher' : `${form.firstName} ${form.lastName}`} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Course">
            <select value={form.courseId} onChange={(event) => set('courseId', event.target.value)} required>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={(event) => set('status', event.target.value)}>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </Field>
          <Field label="First name"><input value={form.firstName} onChange={(event) => set('firstName', event.target.value)} required /></Field>
          <Field label="Last name"><input value={form.lastName} onChange={(event) => set('lastName', event.target.value)} required /></Field>
          <Field label="Email"><input value={form.email || ''} onChange={(event) => set('email', event.target.value)} /></Field>
          <Field label="Phone"><input value={form.phone || ''} onChange={(event) => set('phone', event.target.value)} /></Field>
          <Field label="Teacher number"><input value={form.teacherNumber} onChange={(event) => set('teacherNumber', event.target.value)} placeholder="Leave blank to assign one" /></Field>
        </div>
        <div className="actions">
          {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
          <button className="primary" type="submit">Save</button>
        </div>
      </form>
      {!isNew && (
        <div className="table-wrap" style={{ marginTop: 16 }}>
          <h3>Enrolled students</h3>
          {(initial.students || []).length === 0 ? (
            <p className="muted">No student is assigned yet. The link is written when someone enrolls in this course.</p>
          ) : (
            <table>
              <thead><tr><th>Student</th><th>Number</th><th>Email</th><th>Status</th></tr></thead>
              <tbody>
                {initial.students.map((student) => (
                  <tr key={student.id}>
                    <td>{student.firstName} {student.lastName}</td>
                    <td>{student.studentNumber}</td>
                    <td>{student.email || '—'}</td>
                    <td>{student.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Modal>
  );
}
