import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { fitPhoto } from './photo.js';

const EMPTY = {
  fullName: '',
  username: '',
  email: '',
  phone: '',
  learner: '',
  grade: '',
  board: '',
  password: '',
  confirm: '',
  terms: false,
  remember: false,
  photoBase64: '',
  photoContentType: '',
  photoPreview: '',
};

function splitName(fullName) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') || parts[0] || '' };
}

function passwordOk(password) {
  return password.length >= 8 && password.length <= 128 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export function AuthDialog({ mode, onClose, onSuccess, onSwitch }) {
  const [tab, setTab] = useState(mode);
  const registering = tab === 'register' || tab === 'signup';
  const [form, setForm] = useState(EMPTY);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [boards, setBoards] = useState([]);

  useEffect(() => setTab(mode), [mode]);
  useEffect(() => {
    api('/api/portal/boards').then((data) => setBoards(data.boards || [])).catch(() => setBoards([]));
  }, []);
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
    setError('');
    setNotice('');
    if (registering) {
      if (!form.learner || !form.grade || !form.board) {
        setError('Choose a learner type, a class, and a board.');
        return;
      }
      if (!passwordOk(form.password)) {
        setError('Use at least 8 characters, including a letter and a number.');
        return;
      }
      if (form.password !== form.confirm) {
        setError('Password and confirm password need to match.');
        return;
      }
      if (!form.terms) {
        setError('Agree to the Terms of Service and Privacy Policy to create an account.');
        return;
      }
    }
    setBusy(true);
    try {
      if (registering) {
        const { firstName, lastName } = splitName(form.fullName);
        const data = await api('/api/portal/register', {
          method: 'POST',
          body: {
            firstName,
            lastName,
            email: form.email,
            phone: form.phone,
            username: form.username,
            learnerType: form.learner,
            grade: form.grade,
            board: form.board,
            password: form.password,
            photoBase64: form.photoBase64,
            photoContentType: form.photoContentType,
          },
        });
        onSuccess(data.student, form.grade);
      } else {
        const data = await api('/api/portal/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        });
        onSuccess(data.student, '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fig-backdrop" onClick={onClose} role="presentation">
      <form className={registering ? 'auth-pop signup-pop' : 'auth-pop'} role="dialog" aria-modal="true" aria-label={registering ? 'Sign up' : 'Log in'} onClick={(event) => event.stopPropagation()} onSubmit={onSubmit}>
        <i className="auth-accent" />
        <p className="auth-brand">TECHLEARN ACADEMY</p>
        <button type="button" className="auth-close" aria-label="Close" onClick={onClose}>×</button>
        {tab === 'login' ? (
          <>
            <h2>Welcome back</h2>
            <p className="auth-lead">Log in to continue your learning journey.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            {notice && <p className="query-note">{notice}</p>}
            <label>User ID / Email
              <input autoComplete="username" value={form.email} onChange={(event) => set('email', event.target.value)} required />
            </label>
            <label>Password
              <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={(event) => set('password', event.target.value)} required />
              <button type="button" className="show-pass" onClick={() => setShowPassword((open) => !open)}>{showPassword ? 'Hide' : 'Show'}</button>
            </label>
            <div className="auth-row">
              <label className="check"><input type="checkbox" checked={form.remember} onChange={(event) => set('remember', event.target.checked)} />Remember me</label>
              <button type="button" className="text-link" onClick={() => setNotice('Password reset is not available here. Email info@techlearnacademy.ai from the Contact page.')}>Forgot password?</button>
            </div>
            <button className="auth-submit" type="submit" disabled={busy}>Log In</button>
            <p className="auth-switch">New to TechLearn? <button type="button" onClick={() => onSwitch('register')}>Sign Up</button></p>
          </>
        ) : (
          <>
            <h2>Create your account</h2>
            <p className="auth-lead">Join TechLearn Academy and start exploring.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <label>Full name
              <input value={form.fullName} autoComplete="name" onChange={(event) => set('fullName', event.target.value)} required />
            </label>
            <label>Username
              <input value={form.username} autoComplete="off" onChange={(event) => set('username', event.target.value)} required />
            </label>
            <label>Email
              <input type="email" placeholder="you@example.com" autoComplete="email" value={form.email} onChange={(event) => set('email', event.target.value)} required />
            </label>
            <label>Phone
              <input value={form.phone} autoComplete="tel" placeholder="Optional" onChange={(event) => set('phone', event.target.value)} />
            </label>
            <label>I am a
              <select value={form.learner} onChange={(event) => set('learner', event.target.value)} required>
                <option value="">Select learner type</option>
                <option>Student</option>
                <option>Parent</option>
                <option>Teacher</option>
              </select>
            </label>
            <label>Class
              <select value={form.grade} onChange={(event) => set('grade', event.target.value)} required>
                <option value="">Select class</option>
                <option value="7">Class 7</option>
                <option value="8">Class 8</option>
                <option value="9">Class 9</option>
                <option value="10">Class 10</option>
              </select>
            </label>
            <label>Board
              <select value={form.board} onChange={(event) => set('board', event.target.value)} required>
                <option value="">Select board</option>
                {boards.map((board) => <option key={board.code} value={board.code}>{board.label}</option>)}
              </select>
            </label>
            <label>Picture
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                fitPhoto(file).then((photo) => {
                  set('photoBase64', photo.photoBase64);
                  set('photoContentType', photo.photoContentType);
                  set('photoPreview', photo.preview);
                  setError('');
                }).catch((err) => setError(err.message));
              }} />
            </label>
            {form.photoPreview && <img className="signup-photo" alt="" src={form.photoPreview} />}
            <p className="pass-help">Optional. The picture is resized to a small square and saved on your student record.</p>
            <label>Password
              <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={(event) => set('password', event.target.value)} required />
              <button type="button" className="show-pass" onClick={() => setShowPassword((open) => !open)}>{showPassword ? 'Hide' : 'Show'}</button>
            </label>
            <label>Confirm password
              <input type={showConfirm ? 'text' : 'password'} autoComplete="new-password" value={form.confirm} onChange={(event) => set('confirm', event.target.value)} required />
              <button type="button" className="show-pass" onClick={() => setShowConfirm((open) => !open)}>{showConfirm ? 'Hide' : 'Show'}</button>
            </label>
            <p className="pass-help">Use at least 8 characters, including a letter and a number.</p>
            <label className="check"><input type="checkbox" checked={form.terms} onChange={(event) => set('terms', event.target.checked)} />I agree to the Terms of Service and Privacy Policy.</label>
            <button className="auth-submit" type="submit" disabled={busy}>Create Account</button>
            <p className="auth-switch">Already have an account? <button type="button" onClick={() => onSwitch('login')}>Log In</button></p>
          </>
        )}
      </form>
    </div>
  );
}
