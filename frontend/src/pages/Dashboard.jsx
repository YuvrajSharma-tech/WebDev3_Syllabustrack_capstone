import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import SubjectRow from '../components/SubjectRow.jsx';
import Spinner from '../components/Spinner.jsx';

const COPY = {
  student: ['Your syllabus', 'Tick topics as you revise them. You can only tick topics your teacher has already covered.'],
  teacher: ['Your subjects', 'Mark topics as covered when you finish teaching them.'],
  hod: ['Department overview', 'Plan subjects and see which ones are falling behind their planned dates.'],
};

const percent = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export default function Dashboard() {
  const { user } = useAuth();
  const isStudent = user.role === 'student';
  const [subjects, setSubjects] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [behindOnly, setBehindOnly] = useState(false);

  useEffect(() => {
    api
      .get('/subjects')
      .then((d) => setSubjects(d.subjects))
      .catch((e) => setError(e.message));
  }, []);

  const summary = useMemo(() => {
    if (!subjects) return null;
    const total = subjects.reduce((n, s) => n + s.stats.totalTopics, 0);
    const covered = subjects.reduce((n, s) => n + s.stats.coveredTopics, 0);
    const revised = subjects.reduce((n, s) => n + (s.stats.revisedTopics || 0), 0);
    return {
      count: subjects.length,
      coverage: percent(covered, total),
      revision: percent(revised, covered),
      behind: subjects.filter((s) => s.stats.behind).length,
    };
  }, [subjects]);

  const visible = useMemo(() => {
    if (!subjects) return [];
    const q = query.trim().toLowerCase();
    return subjects.filter(
      (s) =>
        (!behindOnly || s.stats.behind) &&
        (!q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
    );
  }, [subjects, query, behindOnly]);

  const [title, intro] = COPY[user.role];

  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!subjects) return <Spinner label="Loading subjects" />;

  return (
    <>
      <div className="page__head">
        <div>
          <h1>{title}</h1>
          <p className="lede">{intro}</p>
        </div>
        {user.role === 'hod' && (
          <Link className="btn" to="/subjects/new">
            New subject
          </Link>
        )}
      </div>

      <dl className="stats">
        <div className="stat">
          <dt>Subjects</dt>
          <dd>{summary.count}</dd>
        </div>
        <div className="stat">
          <dt>Syllabus covered</dt>
          <dd>{summary.coverage}%</dd>
        </div>
        {isStudent && (
          <div className="stat">
            <dt>Covered topics revised</dt>
            <dd>{summary.revision}%</dd>
          </div>
        )}
        <div className={`stat ${summary.behind ? 'stat--alert' : ''}`}>
          <dt>Behind schedule</dt>
          <dd>{summary.behind}</dd>
        </div>
      </dl>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search by subject name or code"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search subjects"
        />
        <label className="check">
          <input type="checkbox" checked={behindOnly} onChange={(e) => setBehindOnly(e.target.checked)} />
          Behind schedule only
        </label>
      </div>

      <p className="legend">
        <span className="legend__marker" /> The marker on each bar is the planned pace for today.
      </p>

      {visible.length === 0 ? (
        <div className="empty">
          <h2>{subjects.length === 0 ? 'No subjects yet' : 'No subjects match'}</h2>
          <p>
            {subjects.length === 0
              ? user.role === 'hod'
                ? 'Create the first subject with its units, topics and planned dates.'
                : user.role === 'teacher'
                ? 'The HOD has not assigned any subject to you yet.'
                : 'The HOD has not added any subjects yet.'
              : 'Try a different search or turn off the behind schedule filter.'}
          </p>
          {subjects.length === 0 && user.role === 'hod' && (
            <Link className="btn" to="/subjects/new">
              Create a subject
            </Link>
          )}
        </div>
      ) : (
        <ul className="rows">
          {visible.map((s) => (
            <SubjectRow key={s._id} subject={s} isStudent={isStudent} />
          ))}
        </ul>
      )}
    </>
  );
}
