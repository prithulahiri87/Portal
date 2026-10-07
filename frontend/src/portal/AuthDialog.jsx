import { useEffect, useState } from 'react';
import { api } from '../api.js';

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', password: '' };

export function AuthDialog({ mode, courseSlug, onClose, onSuccess }) {
  const [tab, setTab] = useState(mode);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (tab === 'register') {
        const data = await api('/api/portal/register', {
          method: 'POST',
          body: { ...form, courseSlug: courseSlug || undefined },
        });
        onSuccess(data.student, Boolean(courseSlug));
      } else {
        const data = await api('/api/portal/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        });
        onSuccess(data.student, false);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-backdrop" onClick={onClose} role="presentation">
      <form className="portal-dialog" role="dialog" aria-modal="true" aria-label={tab === 'register' ? 'Sign up' : 'Log in'} onClick={(event) => event.stopPropagation()} onSubmit={onSubmit}>
        <div className="dialog-head">
          <h2>{tab === 'register' ? 'Sign up' : 'Log in'}</h2>
          <button type="button" onClick={onClose}>Close</button>
        </div>
        <div className="auth-tabs">
          <button type="button" className={tab === 'login' ? 'on' : ''} onClick={() => setTab('login')}>Log in</button>
          <button type="button" className={tab === 'register' ? 'on' : ''} onClick={() => setTab('register')}>Sign up</button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {tab === 'register' && (
          <>
            <label>First name
              <input value={form.firstName} autoComplete="given-name" onChange={(event) => set('firstName', event.target.value)} required />
            </label>
            <label>Last name
              <input value={form.lastName} autoComplete="family-name" onChange={(event) => set('lastName', event.target.value)} required />
            </label>
            <label>Phone
              <input value={form.phone} autoComplete="tel" onChange={(event) => set('phone', event.target.value)} />
            </label>
          </>
        )}
        <label>Email
          <input type="email" value={form.email} autoComplete="username" onChange={(event) => set('email', event.target.value)} required />
        </label>
        <label>Password
          <input type="password" value={form.password} autoComplete={tab === 'register' ? 'new-password' : 'current-password'} minLength={8} onChange={(event) => set('password', event.target.value)} required />
        </label>
        <button className="portal-pill" type="submit" disabled={busy}>
          {tab === 'register' ? 'Create student account' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
