import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import TopicStrip from '../components/TopicStrip.jsx';
import TopicRow from '../components/TopicRow.jsx';
import Spinner from '../components/Spinner.jsx';
import { plural, todayInput } from '../utils.js';

const FILTERS = [
  ['all', 'All topics'],
  ['to-revise', 'To revise'],
  ['revised', 'Revised'],
];

function AddTopicForm({ subjectId, unitId, onChanged, notify }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayInput());

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/subjects/${subjectId}/topics`, { unitId, title, plannedDate: date });
      notify('Topic added', 'success');
      setTitle('');
      setOpen(false);
      onChanged();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  if (!open) {
    return (
      <button className="btn btn--ghost btn--small" onClick={() => setOpen(true)}>
        Add topic
      </button>
    );
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Topic title" aria-label="Topic title" required />
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Planned date" required />
      <button className="btn btn--small">Add</button>
      <button type="button" className="btn btn--ghost btn--small" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}

export default function SubjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [newUnit, setNewUnit] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api.get(`/subjects/${id}`));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const allTopics = useMemo(() => (data ? data.units.flatMap((u) => u.topics) : []), [data]);

  if (error) {
    return (
      <div className="empty">
        <h2>Could not open this subject</h2>
        <p>{error}</p>
        <Link className="btn" to="/">Back to subjects</Link>
      </div>
    );
  }
  if (!data) return <Spinner label="Loading subject" />;

  const { subject, units, stats } = data;
  const isStudent = user.role === 'student';
  const isHod = user.role === 'hod';

  const showTopic = (t) => {
    if (!isStudent || filter === 'all') return true;
    const covered = t.status === 'covered' || t.status === 'late';
    return filter === 'revised' ? t.revised : covered && !t.revised;
  };

  const addUnit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/subjects/${id}/units`, { title: newUnit });
      notify('Unit added', 'success');
      setNewUnit('');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const renameUnit = async (unit) => {
    const title = window.prompt('Rename unit', unit.title);
    if (!title || title.trim() === unit.title) return;
    try {
      await api.put(`/subjects/${id}/units/${unit._id}`, { title });
      notify('Unit renamed', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteUnit = async (unit) => {
    if (!window.confirm(`Delete "${unit.title}" and all its topics?`)) return;
    try {
      await api.del(`/subjects/${id}/units/${unit._id}`);
      notify('Unit deleted', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteSubject = async () => {
    if (!window.confirm(`Delete ${subject.code} and everything in it? This cannot be undone.`)) return;
    try {
      await api.del(`/subjects/${id}`);
      notify('Subject deleted', 'success');
      navigate('/');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <Link to="/" className="back">Back to subjects</Link>

      <div className="page__head">
        <div>
          <span className="row__code">{subject.code}</span>
          <h1>{subject.name}</h1>
          <p className="row__meta">
            <span>Semester {subject.semester}</span>
            <span>{subject.department}</span>
            <span>{subject.teacher ? subject.teacher.name : 'No teacher assigned'}</span>
          </p>
        </div>
        {isHod && (
          <div className="actions">
            <Link className="btn btn--ghost" to={`/subjects/${id}/edit`}>Edit subject</Link>
            <button className="btn btn--danger" onClick={deleteSubject}>Delete</button>
          </div>
        )}
      </div>

      {stats.behind && (
        <div className="notice notice--behind" role="status">
          <strong>Behind schedule.</strong> {plural(stats.overdueTopics, 'topic')} passed the planned date without being
          covered, the oldest by {plural(stats.maxOverdueDays, 'day')}.
        </div>
      )}

      <section className="panel" aria-label="Progress">
        <div className="panel__bars">
          <div>
            <div className="row__barline">
              <span>Syllabus covered</span>
              <strong>{stats.coveredTopics} of {plural(stats.totalTopics, 'topic')} ({stats.coveragePercent}%)</strong>
            </div>
            <ProgressBar value={stats.coveragePercent} expected={stats.expectedPercent} label="Syllabus covered" />
            <p className="hint">Planned pace for today: {stats.expectedPercent}%.</p>
          </div>
          {isStudent && (
            <div>
              <div className="row__barline">
                <span>Revised</span>
                <strong>{stats.revisedTopics} of {stats.coveredTopics} covered ({stats.revisionPercent}%)</strong>
              </div>
              <ProgressBar value={stats.revisionPercent} tone="revise" label="Revision progress" />
              <p className="hint">
                {stats.coveredTopics - stats.revisedTopics > 0
                  ? `${plural(stats.coveredTopics - stats.revisedTopics, 'covered topic')} still to revise.`
                  : 'Everything covered so far is revised.'}
              </p>
            </div>
          )}
        </div>
        <TopicStrip topics={[...allTopics].sort((a, b) => new Date(a.plannedDate) - new Date(b.plannedDate))} />
        <ul className="key" aria-label="Colour key">
          <li><i className="strip__cell strip__cell--covered" /> Covered</li>
          <li><i className="strip__cell strip__cell--late" /> Covered late</li>
          <li><i className="strip__cell strip__cell--overdue" /> Overdue</li>
          <li><i className="strip__cell strip__cell--upcoming" /> Upcoming</li>
        </ul>
      </section>

      {isStudent && (
        <div className="tabs" role="tablist" aria-label="Filter topics">
          {FILTERS.map(([value, label]) => (
            <button key={value} role="tab" aria-selected={filter === value} className={filter === value ? 'is-on' : ''} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {units.map((unit) => {
        const topics = unit.topics.filter(showTopic);
        return (
          <section key={unit._id} className="unit">
            <header className="unit__head">
              <h2>{unit.title}</h2>
              {isHod && (
                <div className="actions">
                  <button className="btn btn--ghost btn--small" onClick={() => renameUnit(unit)}>Rename</button>
                  <button className="btn btn--danger btn--small" onClick={() => deleteUnit(unit)}>Delete unit</button>
                </div>
              )}
            </header>
            {topics.length === 0 ? (
              <p className="hint">{unit.topics.length === 0 ? 'No topics in this unit yet.' : 'No topics match this filter.'}</p>
            ) : (
              <ul className="topics">
                {topics.map((t) => (
                  <TopicRow key={`${t._id}-${t.status}-${t.plannedDate}-${t.title}`} topic={t} role={user.role} onChanged={load} notify={notify} />
                ))}
              </ul>
            )}
            {isHod && <AddTopicForm subjectId={id} unitId={unit._id} onChanged={load} notify={notify} />}
          </section>
        );
      })}

      {isHod && (
        <form className="inline-form inline-form--unit" onSubmit={addUnit}>
          <input value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder="New unit title" aria-label="New unit title" required />
          <button className="btn btn--small">Add unit</button>
        </form>
      )}
    </>
  );
}
