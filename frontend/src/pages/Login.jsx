import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';

const DEMOS = [
  { label: 'Student', email: 'student1@syllabustrack.dev' },
  { label: 'Teacher', email: 'teacher1@syllabustrack.dev' },
  { label: 'HOD', email: 'hod@syllabustrack.dev' },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth__intro">
        <h1>See how much of the syllabus is left before the exam does.</h1>
        <p>
          Teachers mark topics as covered. Students see the percentage covered per subject and tick off what they have
          revised. The marker on each bar shows where the plan says you should be today.
        </p>
        <div className="sample" aria-hidden="true">
          <div className="row__barline">
            <span>Algorithms</span>
            <strong>44% covered, plan says 67%</strong>
          </div>
          <ProgressBar value={44} expected={67} label="Sample coverage" />
          <div className="row__barline">
            <span>Databases</span>
            <strong>71% covered, plan says 70%</strong>
          </div>
          <ProgressBar value={71} expected={70} label="Sample coverage" />
        </div>
      </section>

      <section className="auth__card">
        <h2>Log in</h2>
        <form onSubmit={onSubmit} noValidate>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={onChange}
              required
            />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--block" disabled={busy}>
            {busy ? 'Logging in...' : 'Log in'}
          </button>
        </form>
        <p className="auth__alt">
          New here? <Link to="/register">Create an account</Link>
        </p>

        {import.meta.env.VITE_DEMO_LOGINS !== 'false' && (
          <div className="demo">
            <span>Demo accounts</span>
            <div>
              {DEMOS.map((d) => (
                <button
                  key={d.label}
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={() => setForm({ email: d.email, password: 'Password@123' })}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
