import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const ROLES = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'hod', label: 'HOD' },
];

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    department: 'CSE',
    semester: '3',
    inviteCode: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');

    const payload = { name: form.name, email: form.email, password: form.password, role: form.role, department: form.department };
    if (form.role === 'student') payload.semester = Number(form.semester);
    else payload.inviteCode = form.inviteCode;

    setBusy(true);
    try {
      await register(payload);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth auth--single">
      <section className="auth__card">
        <h2>Create your account</h2>
        <form onSubmit={onSubmit} noValidate>
          <fieldset className="segmented">
            <legend>I am a</legend>
            {ROLES.map((r) => (
              <label key={r.value} className={form.role === r.value ? 'is-on' : ''}>
                <input type="radio" name="role" value={r.value} checked={form.role === r.value} onChange={onChange} />
                {r.label}
              </label>
            ))}
          </fieldset>

          <div className="field">
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" value={form.name} onChange={onChange} autoComplete="name" required />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" value={form.email} onChange={onChange} autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={onChange}
              autoComplete="new-password"
              required
            />
            <small>At least 8 characters.</small>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="department">Department</label>
              <input id="department" name="department" value={form.department} onChange={onChange} />
            </div>
            {form.role === 'student' && (
              <div className="field">
                <label htmlFor="semester">Semester</label>
                <select id="semester" name="semester" value={form.semester} onChange={onChange}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {form.role !== 'student' && (
            <div className="field">
              <label htmlFor="inviteCode">Invite code</label>
              <input id="inviteCode" name="inviteCode" value={form.inviteCode} onChange={onChange} required />
              <small>Ask your department for the {form.role === 'hod' ? 'HOD' : 'teacher'} invite code.</small>
            </div>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--block" disabled={busy}>
            {busy ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="auth__alt">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </section>
    </div>
  );
}
