import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Crop } from './AcademyHome.jsx';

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
  const ink = tone === 'icse' ? '#2f7a45' : '#2d6cb5';
  const wash = tone === 'icse' ? '#e5f6ea' : '#e3f2ff';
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
  const [busy, setBusy] = useState('');

  function load() {
    return api(`/api/portal/classes/${encodeURIComponent(grade)}`).then(setData);
  }

  useEffect(() => {
    setData(null);
    setError('');
    load().catch((err) => setError(err.message));
  }, [grade, session?.id]);

  async function enroll(boardCode) {
    if (!session) {
      onNeedAuth();
      return;
    }
    setBusy(boardCode);
    setError('');
    try {
      await api(`/api/portal/classes/${encodeURIComponent(grade)}/enroll`, {
        method: 'POST',
        body: { boardCode },
      });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  if (!data && !error) return <p className="portal-status">Loading class…</p>;
  if (!data) return <p className="portal-status">{error}</p>;

  return (
    <article className="path-page">
      <header className="path-hero">
        <Crop className="path-art" style={{ left: 8, top: 8, width: 92, height: 78 }} img={{ w: '1785.71%', h: '355.41%', l: '-67.86%', t: '-141.72%' }} />
        <div>
          <h1>Explore &amp; Choose Your Learning Path, Class {data.grade}!</h1>
          <p>{data.verb}. {data.summary}</p>
        </div>
        <Crop className="path-art" style={{ right: 8, top: 8, width: 92, height: 78 }} img={{ w: '2777.78%', h: '345.51%', l: '-1384.72%', t: '-132.2%' }} />
      </header>
      {error && <p className="form-error">{error}</p>}
      <div className={data.boards.length === 1 ? 'path-boards single' : 'path-boards'}>
        {data.boards.map((board) => {
          const tone = board.code === 'ICSE' ? 'icse' : 'cbse';
          const enrolled = data.enrolledBoard === board.code;
          return (
            <section key={board.code} className={`path-board ${tone}`}>
              <div className="path-board-head">
                <div>
                  <h2>{board.code} Curriculum (Class {data.grade})</h2>
                  <p>{board.goal}</p>
                  <p>{board.annualHours} hours a year. Final project: {board.finalProject}</p>
                </div>
                <button type="button" className="path-go" disabled={busy === board.code || enrolled} onClick={() => enroll(board.code)}>
                  {enrolled ? `Enrolled in ${board.code}` : board.code === 'ICSE' ? 'Start learning' : 'Explore full syllabus'}
                </button>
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
