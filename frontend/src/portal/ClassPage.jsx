import { useEffect, useState } from 'react';
import { api } from '../api.js';

function highlights(topics) {
  return String(topics || '')
    .split(/[,;]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 4);
}

function iconKind(title) {
  const text = title.toLowerCase();
  if (/python|java|code|program|method|class|object|loop|function/.test(text)) return 'code';
  if (/number|arithmetic|math|square|cube|power|expression|point/.test(text)) return 'math';
  if (/data|spread|chart|visual|fair/.test(text)) return 'chart';
  if (/cyber|safety|security|ethic|privacy/.test(text)) return 'shield';
  if (/web|html|network|internet/.test(text)) return 'web';
  if (/ai|machine|generat|model|neural|intelligence/.test(text)) return 'ai';
  if (/project|practical|lab|employ|assess/.test(text)) return 'lab';
  if (/system|architecture|operating|hardware|digital|computer|fundament/.test(text)) return 'computer';
  return 'book';
}

function ModuleIcon({ title, tone }) {
  const kind = iconKind(title);
  const ink = tone === 'icse' ? '#2f7a45' : tone === 'wbbse' ? '#9a5b12' : '#2d6cb5';
  const wash = tone === 'icse' ? '#e5f6ea' : tone === 'wbbse' ? '#fff1dc' : '#e3f2ff';
  return (
    <svg className="path-icon" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill={wash} />
      {kind === 'code' && <path d="M18 18l-6 6 6 6M30 18l6 6-6 6M26 16l-4 16" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === 'math' && <path d="M16 32l6-16h4l6 16M18 26h12" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === 'chart' && <path d="M14 32V22M22 32V16M30 32V24M38 32V18" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />}
      {kind === 'shield' && <path d="M24 12l10 4v8c0 7-4.5 11-10 13-5.5-2-10-6-10-13v-8l10-4z" fill="none" stroke={ink} strokeWidth="2.2" />}
      {kind === 'web' && <><circle cx="24" cy="24" r="10" fill="none" stroke={ink} strokeWidth="2.2" /><path d="M14 24h20M24 14c3 3 3 17 0 20M24 14c-3 3-3 17 0 20" fill="none" stroke={ink} strokeWidth="2" /></>}
      {kind === 'ai' && <><rect x="15" y="18" width="18" height="14" rx="4" fill="none" stroke={ink} strokeWidth="2.2" /><circle cx="20" cy="25" r="1.4" fill={ink} /><circle cx="28" cy="25" r="1.4" fill={ink} /><path d="M24 18v-4M18 16h12" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" /></>}
      {kind === 'lab' && <path d="M20 14h8M22 14v8l-6 12a6 6 0 0 0 5 8h6a6 6 0 0 0 5-8l-6-12v-8" fill="none" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />}
      {kind === 'computer' && <><rect x="12" y="16" width="24" height="16" rx="2" fill="none" stroke={ink} strokeWidth="2.2" /><path d="M20 36h8M24 32v4" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" /></>}
      {kind === 'book' && <path d="M16 14h14a4 4 0 0 1 4 4v16H20a4 4 0 0 0-4 4V14zM16 14a4 4 0 0 0-4 4v20" fill="none" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />}
    </svg>
  );
}

export function ClassPage({ grade, session, onNeedAuth }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    api(`/api/portal/classes/${encodeURIComponent(grade)}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [grade, session?.id, session?.board]);

  function openChatbot() {
    if (!session?.id) {
      onNeedAuth();
      return;
    }
    const url = new URL('http://127.0.0.1:8000/');
    url.searchParams.set('student_id', session.id);
    url.searchParams.set('class', String(session.gradeLevel || data.grade || ''));
    if (session.accountId) url.searchParams.set('account_id', session.accountId);
    if (session.accountName) url.searchParams.set('account_name', session.accountName);
    window.location.assign(url.toString());
  }

  if (!data && !error) return <p className="portal-status">Loading class…</p>;
  if (!data) return <p className="portal-status">{error}</p>;

  return (
    <article className="path-page">
      <header className="path-hero">
        <img className="path-mascot" alt="" src="/portal/academy/faq-robot.png" />
        <div>
          <h1>Explore &amp; Choose Your Learning Path, Class {data.grade}!</h1>
          <p>{data.verb}. {data.summary}</p>
        </div>
        <img className="path-mascot" alt="" src="/portal/academy/robot-books.png" />
      </header>
      <div className="path-launch">
        <img className="path-chat" alt="" src="/portal/academy/assistant.svg" />
        <button type="button" className="path-go" onClick={openChatbot}>Go to Home</button>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className={data.boards.length === 1 ? 'path-boards single' : 'path-boards'}>
        {data.boards.map((board) => {
          const tone = String(board.code || '').toLowerCase();
          return (
            <section key={board.code} className={`path-board ${tone}`}>
              <div className="path-board-head">
                <h2>{board.label} Curriculum (Class {data.grade})</h2>
                <p>{board.goal}</p>
                <p>{board.annualHours} hours a year. Final project: {board.finalProject}</p>
              </div>
              {board.subjects.map((subject) => (
                <div key={subject.name} className="path-subject">
                  <h3>{subject.name}</h3>
                  {subject.teacher && <p className="path-teacher">Teacher {subject.teacher.name}</p>}
                  {subject.modules.map((module) => (
                    <article key={module.id} className="path-card">
                      <ModuleIcon title={module.title} tone={tone} />
                      <div>
                        <h4>{module.title}</h4>
                        <p>{module.outcome}</p>
                        <div className="path-highlights">
                          <strong>Highlights:</strong>
                          <ul>
                            {highlights(module.topics).map((item) => <li key={item}>{item}</li>)}
                          </ul>
                        </div>
                        {module.hours && <p className="path-extra"><strong>Time:</strong> {module.hours}</p>}
                        {module.lessons?.length > 0 && (
                          <div className="path-highlights">
                            <strong>Lessons:</strong>
                            <ul>
                              {module.lessons.map((lesson) => <li key={lesson.id}><strong>{lesson.title}.</strong> {lesson.details}</li>)}
                            </ul>
                          </div>
                        )}
                        {module.lab && <p className="path-extra"><strong>Lab:</strong> {module.lab.title}. {module.lab.details}</p>}
                        {module.assessment && <p className="path-extra"><strong>Assessment:</strong> {module.assessment}</p>}
                        {module.status && <p className="path-status">{module.status}{module.score === null || module.score === undefined ? '' : ` · ${module.score}/100`}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </article>
  );
}
