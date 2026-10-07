import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatInr, Paragraphs } from './content.jsx';

export function CoursePage({ slug, session, onEnroll, onNeedAuth }) {
  const [course, setCourse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCourse(null);
    setError('');
    api(`/api/portal/courses/${encodeURIComponent(slug)}`)
      .then(setCourse)
      .catch((err) => setError(err.message));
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
            <p className="enrolled-note">You are enrolled. Lessons are saved on your student record.</p>
          ) : (
            <button type="button" className="portal-pill enroll-btn" disabled={busy} onClick={enroll}>
              {session ? 'Enroll' : 'Log in to enroll'}
            </button>
          )}
          {error && <p className="form-error">{error}</p>}
        </div>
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
