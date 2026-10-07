import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banner } from '../components.jsx';

export function Assignments() {
  const [data, setData] = useState({ templates: [], progress: [], enrollments: [] });
  const [error, setError] = useState('');
  const [weeks, setWeeks] = useState({});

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
      </div>
      <Banner message={error} />
      <div className="table-wrap">
        <h2>Course assignments</h2>
        <table>
          <thead>
            <tr><th>Course</th><th>When</th><th>Title</th><th>Questions</th></tr>
          </thead>
          <tbody>
            {data.templates.map((row) => (
              <tr key={row.id}>
                <td>{row.courseTitle}</td>
                <td>{row.kind === 'completion' ? `Course completion · week ${row.afterWeek}` : `After week ${row.afterWeek}`}</td>
                <td>{row.title}</td>
                <td>{row.questionCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap" style={{ marginTop: 16 }}>
        <h2>Student week progress</h2>
        <table>
          <thead>
            <tr><th>Student</th><th>Course</th><th>Weeks completed</th><th>Course length</th><th>Status</th><th></th></tr>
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
                <td><button type="button" className="primary" onClick={() => saveWeeks(row)}>Save weeks</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap" style={{ marginTop: 16 }}>
        <h2>Student assignment progress</h2>
        <table>
          <thead>
            <tr><th>Student</th><th>Course</th><th>Assignment</th><th>Status</th><th>Question and answer</th></tr>
          </thead>
          <tbody>
            {data.progress.length === 0 && (
              <tr><td colSpan={5}>No assignment has been given yet. Save a student’s completed weeks to issue the next one.</td></tr>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
