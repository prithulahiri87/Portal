import { useEffect, useRef, useState } from 'react';
import './assistant.css';
import './synthetic-chat-demo.css';

const API_ROOT = '/synthetic-demo-api';
const SUGGESTIONS = [
  'What is an algorithm?',
  'What does the diamond symbol mean in a flowchart?',
  'How many steps does the algorithm have?',
];

export function CourseAssistant() {
  const [profile, setProfile] = useState(null);
  const [messages, setMessages] = useState([]);
  const [history, setHistory] = useState([]);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const threadRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    document.title = 'TechLearn Academy · Simulation Mode';
    fetch(`${API_ROOT}/health`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || data.mode !== 'Simulation Mode') {
          throw new Error('The local simulation service is not ready.');
        }

        setProfile(data.profile);
        setReady(true);
      })
      .catch(() => {
        setNotice('Start the local synthetic demo API in a second terminal. No Portal API or database is required.');
      });
  }, []);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  async function ask(question) {
    const text = question.trim();
    if (!text || busy || !ready) return;

    setBusy(true);
    setNotice('');
    setDraft('');
    try {
      const response = await fetch(`${API_ROOT}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || 'The synthetic chat request was rejected.');
        return;
      }
      setMessages((current) => [
        ...current,
        { role: 'user', content: text },
        { role: 'assistant', response: data },
      ]);
      setHistory((current) => [
        ...current,
        { role: 'user', content: text },
      ].slice(-8));
    } catch {
      setNotice('The local synthetic demo API could not be reached.');
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function submit(event) {
    event.preventDefault();
    ask(draft);
  }

  function clearConversation() {
    setMessages([]);
    setHistory([]);
    setNotice('');
    setDraft('');
    inputRef.current?.focus();
  }

  return (
    <div className="synthetic-demo-shell">
      <div className="spl-app" data-theme="light">
        <div className="app">
          <aside className="sidebar">
            <div className="brand-row">
              <div className="brand">
                <div className="logo demo-logo" aria-hidden="true">T</div>
                <p className="brand-name">TechLearn Academy</p>
              </div>
              <span className="badge simulation-badge">SIMULATION MODE</span>
            </div>
            <button type="button" className="new-chat" onClick={clearConversation}>
              New synthetic chat
            </button>
            <div className="chats">
              <h2>Simulation profile</h2>
              <section className="demo-profile-card" aria-label="Synthetic student profile">
                <strong>{profile?.student || 'Synthetic student'}</strong>
                <span>ICSE · Class 7</span>
                <span>Computer Science</span>
              </section>
              <p className="demo-sidebar-note">Conversation stays in browser memory and resets when this page reloads.</p>
            </div>
            <a className="demo-back-link" href="/#home">Back to Portal</a>
          </aside>

          <main className="main">
            <header className="chat-header">
              <div className="identity">
                <div className="avatar lg demo-avatar" aria-hidden="true">AI</div>
                <div className="identity-text">
                  <div className="title-row">
                    <p className="bot-name">Classroom Study Assistant</p>
                    <span className="model">LOCAL MOCK</span>
                  </div>
                  <div className="status-row">
                    <span className="demo-status-dot" aria-hidden="true" />
                    <p>Presidio screen · in-memory synthetic retrieval · deterministic answers</p>
                  </div>
                </div>
              </div>
              <span className="badge simulation-badge">SIMULATION MODE</span>
            </header>

            <section className="thread" ref={threadRef} aria-live="polite" aria-label="Chat conversation">
              {messages.length === 0 ? (
                <div className="start-screen">
                  <span className="badge simulation-badge">SYNTHETIC PROFILE · NO REAL STUDENT DATA</span>
                  <h1>Explore Class 7 Computer Science</h1>
                  <p className="demo-intro">
                    This isolated demo uses original synthetic lesson notes, fixed scope checks,
                    local Presidio screening and a deterministic mock answer provider.
                    Detected personal data is rejected and not saved.
                  </p>
                  <div className="suggest-row">
                    {SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        className="suggest-card"
                        disabled={!ready || busy}
                        onClick={() => ask(suggestion)}
                      >
                        <span className="card-title">Try a synthetic question</span>
                        <p>{suggestion}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message, index) => (
                  <ChatMessage key={`${message.role}-${index}`} message={message} />
                ))
              )}
              {busy && <div className="compose-status" role="status">Simulation is processing locally…</div>}
            </section>

            {notice && <p className="demo-notice" role="status">{notice}</p>}

            <form className="composer" onSubmit={submit}>
              <div className="capsule">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  maxLength={500}
                  placeholder="Ask about algorithms or flowcharts. Do not enter personal data."
                  aria-label="Ask the synthetic study assistant"
                  disabled={!ready || busy}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <div className="trailing">
                  <button className="send" type="submit" disabled={!ready || busy || !draft.trim()} aria-label="Send message">
                    <span aria-hidden="true">↑</span>
                  </button>
                </div>
              </div>
              <div className="composer-foot">
                <span className="badge simulation-badge">SIMULATION MODE</span>
                <span className="demo-footnote">No external LLM, cloud, Storage, or Portal API calls.</span>
              </div>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
}

function ChatMessage({ message }) {
  if (message.role === 'user') {
    return (
      <div className="row user">
        <div className="stack">
          <div className="bubble user"><p>{message.content}</p></div>
        </div>
      </div>
    );
  }

  const response = message.response;
  const fields = response.followup
    ? [
      ['Detail explanation', response.detail_explanation],
      ['Example', response.example],
      ['Picture', response.picture],
      ['Live example', response.live_example],
      ['Conclusion', response.conclusion],
    ]
    : [
      ['Story', response.story],
      ['Analogy', response.analogy],
      ['Diagram', response.diagram],
      ['Demonstration', response.demonstration],
      ['Hands-on activity', response.hands_on],
    ];

  return (
    <div className="row">
      <div className="initials demo-avatar" aria-hidden="true">AI</div>
      <div className="stack">
        <div className="bubble">
          <p className="tutor-reply">{response.reply || response.answer}</p>
          {fields.filter(([, text]) => text).map(([label, text]) => (
            <section className="tutor-section" key={label}>
              <h3>{label}</h3>
              <p>{text}</p>
            </section>
          ))}
          {response.questions?.length > 0 && (
            <section className="tutor-section">
              <h3>Practice questions</h3>
              <ul>{response.questions.map((question) => <li key={question}>{question}</li>)}</ul>
            </section>
          )}
        </div>
        {response.sources?.length > 0 && (
          <div className="demo-citations" aria-label="Source citations">
            <strong>Sources</strong>
            {response.sources.map((source) => (
              <div className="demo-citation" key={`${source.metadata.document_id}-${source.metadata.child_id}`}>
                <span>{source.metadata.title}</span>
                <span>{source.metadata.section} · page {source.metadata.page}</span>
                <small>Version {source.metadata.version_id} · {source.metadata.source_reference}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}