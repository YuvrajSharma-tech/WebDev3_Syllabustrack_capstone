import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Spinner from '../components/Spinner.jsx';
import { todayInput } from '../utils.js';

const emptyTopic = () => ({ title: '', plannedDate: '' });
const emptyUnit = () => ({ title: '', topics: [emptyTopic()] });

// HOD page. /subjects/new builds a whole subject (units, topics, planned dates).
// /subjects/:id/edit only edits the subject details - units and topics are edited on the subject page.
export default function SubjectForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const [meta, setMeta] = useState({ code: '', name: '', department: 'CSE', semester: '3', teacher: '' });
  const [units, setUnits] = useState([emptyUnit()]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const jobs = [api.get('/users/teachers').then((d) => setTeachers(d.teachers))];
    if (isEdit) {
      jobs.push(
        api.get(`/subjects/${id}`).then(({ subject }) =>
          setMeta({
            code: subject.code,
            name: subject.name,
            department: subject.department || '',
            semester: String(subject.semester),
            teacher: subject.teacher ? subject.teacher._id : '',
          })
        )
      );
    }
    Promise.all(jobs)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const onMeta = (e) => setMeta({ ...meta, [e.target.name]: e.target.value });

  const setUnit = (i, patch) => setUnits(units.map((u, idx) => (idx === i ? { ...u, ...patch } : u)));
  const setTopic = (i, j, patch) =>
    setUnit(i, { topics: units[i].topics.map((t, idx) => (idx === j ? { ...t, ...patch } : t)) });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const base = {
      code: meta.code,
      name: meta.name,
      department: meta.department,
      semester: Number(meta.semester),
      teacher: meta.teacher || null,
    };

    setBusy(true);
    try {
      if (isEdit) {
        await api.put(`/subjects/${id}`, base);
        notify('Subject saved', 'success');
        navigate(`/subjects/${id}`);
        return;
      }

      // Drop empty topic rows, then check the rest before sending.
      const cleanUnits = units.map((u) => ({
        title: u.title.trim(),
        topics: u.topics.filter((t) => t.title.trim() || t.plannedDate),
      }));
      for (const u of cleanUnits) {
        if (!u.title) throw new Error('Every unit needs a title');
        for (const t of u.topics) {
          if (!t.title.trim() || !t.plannedDate) throw new Error(`Topic "${t.title || '(untitled)'}" in "${u.title}" needs a title and a planned date`);
        }
      }
      const { subject } = await api.post('/subjects', { ...base, units: cleanUnits });
      notify('Subject created', 'success');
      navigate(`/subjects/${subject._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner label="Loading form" />;

  return (
    <>
      <Link to={isEdit ? `/subjects/${id}` : '/'} className="back">Back</Link>
      <div className="page__head">
        <div>
          <h1>{isEdit ? 'Edit subject' : 'New subject'}</h1>
          <p className="lede">
            {isEdit
              ? 'Change the subject details. Add, rename or remove units and topics on the subject page.'
              : 'Add the units and topics of the syllabus, each with the date it should be covered by.'}
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="form" noValidate>
        <div className="field-row field-row--4">
          <div className="field">
            <label htmlFor="code">Subject code</label>
            <input id="code" name="code" value={meta.code} onChange={onMeta} placeholder="CS301" required />
          </div>
          <div className="field field--wide">
            <label htmlFor="name">Subject name</label>
            <input id="name" name="name" value={meta.name} onChange={onMeta} placeholder="Design and Analysis of Algorithms" required />
          </div>
          <div className="field">
            <label htmlFor="semester">Semester</label>
            <select id="semester" name="semester" value={meta.semester} onChange={onMeta}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="department">Department</label>
            <input id="department" name="department" value={meta.department} onChange={onMeta} />
          </div>
          <div className="field">
            <label htmlFor="teacher">Teacher</label>
            <select id="teacher" name="teacher" value={meta.teacher} onChange={onMeta}>
              <option value="">Not assigned yet</option>
              {teachers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </div>
        </div>

        {!isEdit && (
          <div className="builder">
            {units.map((unit, i) => (
              <fieldset key={i} className="builder__unit">
                <legend>Unit {i + 1}</legend>
                <div className="inline-form">
                  <input value={unit.title} onChange={(e) => setUnit(i, { title: e.target.value })} placeholder="Unit title, e.g. Divide and conquer" aria-label={`Unit ${i + 1} title`} />
                  {units.length > 1 && (
                    <button type="button" className="btn btn--danger btn--small" onClick={() => setUnits(units.filter((_, idx) => idx !== i))}>
                      Remove unit
                    </button>
                  )}
                </div>
                {unit.topics.map((topic, j) => (
                  <div key={j} className="inline-form builder__topic">
                    <input value={topic.title} onChange={(e) => setTopic(i, j, { title: e.target.value })} placeholder="Topic title" aria-label={`Unit ${i + 1} topic ${j + 1} title`} />
                    <input type="date" value={topic.plannedDate} min="2020-01-01" onChange={(e) => setTopic(i, j, { plannedDate: e.target.value })} aria-label={`Unit ${i + 1} topic ${j + 1} planned date`} />
                    <button type="button" className="btn btn--ghost btn--small" onClick={() => setUnit(i, { topics: unit.topics.filter((_, idx) => idx !== j) })} aria-label="Remove topic">
                      Remove
                    </button>
                  </div>
                ))}
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setUnit(i, { topics: [...unit.topics, { title: '', plannedDate: todayInput() }] })}>
                  Add topic
                </button>
              </fieldset>
            ))}
            <button type="button" className="btn btn--ghost" onClick={() => setUnits([...units, emptyUnit()])}>
              Add unit
            </button>
          </div>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="actions">
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : isEdit ? 'Save changes' : 'Create subject'}</button>
          <Link className="btn btn--ghost" to={isEdit ? `/subjects/${id}` : '/'}>Cancel</Link>
        </div>
      </form>
    </>
  );
}
