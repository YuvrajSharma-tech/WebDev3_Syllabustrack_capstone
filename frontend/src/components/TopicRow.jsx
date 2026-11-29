import { useState } from 'react';
import { api } from '../api/client.js';
import StatusBadge from './StatusBadge.jsx';
import { formatDate, plural, toInputDate, todayInput } from '../utils.js';

// One topic line. What buttons you see depends on your role:
//  student: tick "revised" (covered topics only)   teacher/HOD: mark covered, undo   HOD: edit, delete
export default function TopicRow({ topic, role, onChanged, notify }) {
  const [mode, setMode] = useState(null); // null | 'cover' | 'edit'
  const [coverDate, setCoverDate] = useState(todayInput());
  const [title, setTitle] = useState(topic.title);
  const [planned, setPlanned] = useState(toInputDate(topic.plannedDate));
  const [busy, setBusy] = useState(false);
  const [revised, setRevised] = useState(Boolean(topic.revised)); // ticked instantly, undone if the server says no

  const isCovered = topic.status === 'covered' || topic.status === 'late';
  const canCover = role === 'teacher' || role === 'hod';

  const run = async (action, successMessage) => {
    setBusy(true);
    try {
      await action();
      if (successMessage) notify(successMessage, 'success');
      setMode(null);
      await onChanged();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleRevised = async (checked) => {
    setRevised(checked);
    try {
      await api.patch(`/topics/${topic._id}/revise`, { revised: checked });
      await onChanged();
    } catch (err) {
      setRevised(!checked);
      notify(err.message, 'error');
    }
  };

  if (mode === 'edit') {
    return (
      <li className="topic topic--editing">
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => api.put(`/topics/${topic._id}`, { title, plannedDate: planned }), 'Topic saved');
          }}
        >
          <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Topic title" required />
          <input type="date" value={planned} onChange={(e) => setPlanned(e.target.value)} aria-label="Planned date" required />
          <button className="btn btn--small" disabled={busy}>Save topic</button>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setMode(null)}>Cancel</button>
        </form>
      </li>
    );
  }

  return (
    <li className={`topic topic--${topic.status}`}>
      <div className="topic__main">
        <div className="topic__title">
          <StatusBadge status={topic.status} />
          <span>{topic.title}</span>
        </div>
        <p className="topic__dates">
          <span>Planned {formatDate(topic.plannedDate)}</span>
          {isCovered && (
            <span>
              Covered {formatDate(topic.coveredOn)}
              {topic.status === 'late' && ` (${plural(topic.delayDays, 'day')} late)`}
            </span>
          )}
          {topic.status === 'overdue' && <span className="text-behind">{plural(topic.delayDays, 'day')} past the planned date</span>}
        </p>
      </div>

      <div className="topic__actions">
        {role === 'student' && (
          <label className={`check check--revise ${!isCovered ? 'is-disabled' : ''}`} title={isCovered ? '' : 'Your teacher has not covered this topic yet'}>
            <input
              type="checkbox"
              checked={revised}
              disabled={!isCovered}
              onChange={(e) => toggleRevised(e.target.checked)}
            />
            Revised
          </label>
        )}

        {canCover && mode === 'cover' && (
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => api.patch(`/topics/${topic._id}/cover`, { coveredOn: coverDate }), 'Marked as covered');
            }}
          >
            <input type="date" value={coverDate} max={todayInput()} onChange={(e) => setCoverDate(e.target.value)} aria-label="Date covered" required />
            <button className="btn btn--small" disabled={busy}>Save</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setMode(null)}>Cancel</button>
          </form>
        )}

        {canCover && mode !== 'cover' &&
          (isCovered ? (
            <button className="btn btn--ghost btn--small" disabled={busy} onClick={() => run(() => api.patch(`/topics/${topic._id}/uncover`), 'Marked as not covered')}>
              Undo covered
            </button>
          ) : (
            <button className="btn btn--small" onClick={() => setMode('cover')}>Mark covered</button>
          ))}

        {role === 'hod' && mode === null && (
          <>
            <button className="btn btn--ghost btn--small" onClick={() => setMode('edit')}>Edit</button>
            <button
              className="btn btn--danger btn--small"
              disabled={busy}
              onClick={() => window.confirm(`Delete the topic "${topic.title}"?`) && run(() => api.del(`/topics/${topic._id}`), 'Topic deleted')}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </li>
  );
}
