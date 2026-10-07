import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatInr, Paragraphs } from './content.jsx';

export function CoursePage({ slug, session, onEnroll, onNeedAuth }) {
  const [course, setCourse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function load() {
    return api(`/api/portal/courses/${encodeURIComponent(slug)}`).then(setCourse);
  }

  useEffect(() => {
    setCourse(null);
    setError('');
    load().catch((err) => setError(err.message));
  }, [slug, session?.id]);

  async function enroll() {
    if (!session) {
      onNeedAuth(slug);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onEnroll(slug);
      setCourse(await api(`/api/portal/courses/${encodeURIComponent(slug)}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!course && !error) return <p className="portal-status">Loading course…</p>;
  if (!course) return <p className="portal-status">{error}</p>;

  return (
    <article className="course-page">
      <div className="course-layout">
        {course.artworkStyle === 'python' ? (
          <div className="course-python detail">
            {course.artworkUrl && <img className="asset" alt="" src={course.artworkUrl} width={62} height={62} />}
          </div>
        ) : (
          course.artworkUrl && <img className="course-cover detail" alt="" src={course.artworkUrl} />
        )}
        <div>
          <h1>{course.title}</h1>
          <p className="summary">{course.summary}</p>
          <p className="price">{formatInr(course.priceInr)}</p>
          <div className="meta-row detail-meta">
            <span className="meta-item">
              <img className="asset" alt="" src="/portal/calendar-days.svg" width={11} height={11} />
              {course.durationWeeks} Weeks
            </span>
            <span className="meta-item">
              <img className="asset" alt="" src="/portal/users.svg" width={11} height={11} />
              {course.learnerLabel}
            </span>
            <span className="meta-item">
              <img className="asset" alt="" src="/portal/clock.svg" width={11} height={11} />
              {course.studyHours} Hours
            </span>
          </div>
          {course.enrolled ? (
            <div className="enroll-actions">
              <p className="enrolled-note">
                You are enrolled. Lessons are saved on your student record. Weeks completed: {course.weeksCompleted ?? 0}.
                {course.teacher ? ` Teacher ${course.teacher.name} (${course.teacher.teacherNumber}) is assigned from this course.` : ' No active teacher is stored for this course yet.'}
              </p>
              <AssignmentList
                items={course.assignments || []}
                onSubmitted={() => load().catch((err) => setError(err.message))}
                onError={setError}
              />
              <button
                type="button"
                className="portal-pill enroll-btn"
                onClick={() => {
                  const url = new URL('http://127.0.0.1:8000/');
                  url.searchParams.set('course_id', course.id);
                  url.searchParams.set('course', course.title);
                  url.searchParams.set('slug', slug);
                  window.location.assign(url.toString());
                }}
              >
                Open course assistant
              </button>
            </div>
          ) : (
            <button type="button" className="portal-pill enroll-btn" disabled={busy} onClick={enroll}>
              {session ? 'Enroll' : 'Log in to enroll'}
            </button>
          )}
          {error && <p className="form-error">{error}</p>}
        </div>
      </div>
      <div className="lesson-list">
        <h2>Week modules</h2>
        {(course.modules || []).map((module) => (
          <section key={module.id} className="lesson">
            <h2>Week {module.weekNumber} · {module.title}</h2>
            <Paragraphs text={module.details} />
            {(module.files || []).map((file) => (
              <p key={file.id}>
                {file.imageUrl ? <img alt={file.fileName} src={file.imageUrl} /> : file.fileName}
              </p>
            ))}
          </section>
        ))}
      </div>
      <div className="lesson-list">
        {(course.lessons || []).map((lesson) => (
          <section key={lesson.id} className="lesson">
            <h2>{lesson.title}</h2>
            <Paragraphs text={lesson.body} />
            {lesson.imageUrl && <img alt="" src={lesson.imageUrl} />}
          </section>
        ))}
      </div>
    </article>
  );
}

function AssignmentList({ items, onSubmitted, onError }) {
  if (!items.length) {
    return <p className="enrolled-note">An assignment is given after every 3 completed weeks, and again when the course is finished.</p>;
  }
  return items.map((item) => <AssignmentCard key={item.id} item={item} onSubmitted={onSubmitted} onError={onError} />);
}

function AssignmentCard({ item, onSubmitted, onError }) {
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const done = item.status === 'Submitted';

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    onError('');
    try {
      await api(`/api/portal/assignments/${item.id}/submit`, {
        method: 'POST',
        body: {
          answers: (item.questions || []).map((question) => ({
            questionId: question.id,
            answer: answers[question.id] || '',
          })),
        },
      });
      await onSubmitted();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="lesson">
      <h2>{item.title}</h2>
      <p>{item.kind === 'completion' ? 'Course completion' : `After week ${item.afterWeek}`} · {item.status}</p>
      {done ? (item.answers || []).map((answer) => (
        <p key={answer.sortOrder}><strong>{answer.question}</strong> {answer.answer}</p>
      )) : (
        <form onSubmit={submit}>
          {(item.questions || []).map((question) => (
            <label key={question.id} className="field">
              <span>{question.question}</span>
              <textarea value={answers[question.id] || ''} rows={3} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} required />
            </label>
          ))}
          <button className="portal-pill enroll-btn" type="submit" disabled={busy}>Submit assignment</button>
        </form>
      )}
    </section>
  );
}
