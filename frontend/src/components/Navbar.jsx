import { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABEL } from '../utils.js';

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="SyllabusTrack home">
      <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
        <rect x="3" y="8" width="26" height="5" rx="2.5" fill="var(--line)" />
        <rect x="3" y="8" width="16" height="5" rx="2.5" fill="var(--cover)" />
        <rect x="3" y="19" width="26" height="5" rx="2.5" fill="var(--line)" />
        <rect x="3" y="19" width="9" height="5" rx="2.5" fill="var(--revise)" />
        <rect x="22" y="4" width="2.5" height="13" rx="1.25" fill="var(--behind)" />
      </svg>
      <span>SyllabusTrack</span>
    </Link>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('st_theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="nav">
      <div className="nav__inner">
        <Brand />
        <nav className="nav__links" aria-label="Main">
          {user && (
            <NavLink to="/" end>
              {user.role === 'student' ? 'My syllabus' : 'Subjects'}
            </NavLink>
          )}
          {user && user.role === 'hod' && <NavLink to="/subjects/new">New subject</NavLink>}
        </nav>
        <div className="nav__right">
          <button
            className="btn btn--ghost btn--small"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          {user ? (
            <>
              <span className="nav__user">
                {user.name}
                <span className={`role role--${user.role}`}>{ROLE_LABEL[user.role]}</span>
              </span>
              <button className="btn btn--ghost btn--small" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <Link className="btn btn--small" to="/login">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
