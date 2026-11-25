import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { fitPhoto } from './photo.js';

function passwordOk(password) {
  return password.length >= 8 && password.length <= 128 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export function ProfileDialog({ student, onClose, onSaved }) {
  const [form, setForm] = useState({
    firstName: student.firstName || '',
    lastName: student.lastName || '',
    username: student.username || '',
    email: student.email || '',
    phone: student.phone || '',
    learnerType: student.learnerType || 'Student',
    grade: student.gradeLevel || '',
    board: student.board || '',
    currentPassword: '',
    password: '',
    confirm: '',
    photoBase64: '',
    photoContentType: '',
    photoPreview: student.hasPhoto ? `/api/portal/me/photo?v=${encodeURIComponent(student.updatedAt || '')}` : '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [boards, setBoards] = useState([]);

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
    if (form.password || form.confirm || form.currentPassword) {
      if (!form.password) {
        setError('Enter a new password, or leave the password fields blank.');
        return;
      }
      if (!passwordOk(form.password)) {
        setError('Use at least 8 characters, including a letter and a number.');
        return;
      }
      if (form.password !== form.confirm) {
        setError('New password and confirm password need to match.');
        return;
      }
      if (!form.currentPassword) {
        setError('Enter your current password to change it.');
        return;
      }
    }
    setBusy(true);
    try {
      const data = await api('/api/portal/me', {
        method: 'PATCH',
        body: {
          firstName: form.firstName,
          lastName: form.lastName,
          username: form.username,
          email: form.email,
          phone: form.phone,
          learnerType: form.learnerType,
          grade: form.grade,
          board: form.board,
          currentPassword: form.currentPassword,
          password: form.password,
          photoBase64: form.photoBase64,
          photoContentType: form.photoContentType,
        },
      });
      onSaved(data.student);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fig-backdrop" onClick={onClose} role="presentation">
      <form className="auth-pop signup-pop" role="dialog" aria-modal="true" aria-label="Profile" onClick={(event) => event.stopPropagation()} onSubmit={onSubmit}>
        <i className="auth-accent" />
        <p className="auth-brand">TECHLEARN ACADEMY</p>
        <button type="button" className="auth-close" aria-label="Close" onClick={onClose}>×</button>
        <h2>Profile</h2>
        <p className="auth-lead">Your registration details. Student number {student.studentNumber}.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <label>First name
          <input value={form.firstName} autoComplete="given-name" onChange={(event) => set('firstName', event.target.value)} required />
        </label>
        <label>Last name
          <input value={form.lastName} autoComplete="family-name" onChange={(event) => set('lastName', event.target.value)} required />
        </label>
        <label>Username
          <input value={form.username} autoComplete="off" onChange={(event) => set('username', event.target.value)} required />
        </label>
        <label>Email
          <input type="email" autoComplete="email" value={form.email} onChange={(event) => set('email', event.target.value)} required />
        </label>
        <label>Phone
          <input value={form.phone} autoComplete="tel" placeholder="Optional" onChange={(event) => set('phone', event.target.value)} />
        </label>
        <label>I am a
          <select value={form.learnerType} onChange={(event) => set('learnerType', event.target.value)} required>
            <option>Student</option>
            <option>Parent</option>
            <option>Teacher</option>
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
        <p className="pass-help">A new picture is resized to a small square and replaces the one on your student record.</p>
        <label>Class
          <select value={form.grade} onChange={(event) => set('grade', event.target.value)} required>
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
        <label>Current password
          <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={form.currentPassword} placeholder="Only to change your password" onChange={(event) => set('currentPassword', event.target.value)} />
          <button type="button" className="show-pass" onClick={() => setShowPassword((open) => !open)}>{showPassword ? 'Hide' : 'Show'}</button>
        </label>
        <label>New password
          <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.password} placeholder="Leave blank to keep it" onChange={(event) => set('password', event.target.value)} />
        </label>
        <label>Confirm new password
          <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.confirm} onChange={(event) => set('confirm', event.target.value)} />
        </label>
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Saving' : 'Save profile'}</button>
      </form>
    </div>
  );
}
