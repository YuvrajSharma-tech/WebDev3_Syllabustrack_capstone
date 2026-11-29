import { Link } from 'react-router-dom';
import ProgressBar from './ProgressBar.jsx';
import { plural } from '../utils.js';

export default function SubjectRow({ subject, isStudent }) {
  const s = subject.stats;
  return (
    <li>
      <Link to={`/subjects/${subject._id}`} className={`row ${s.behind ? 'row--behind' : ''}`}>
        <div className="row__main">
          <span className="row__code">{subject.code}</span>
          <h3 className="row__name">{subject.name}</h3>
          <p className="row__meta">
            <span>Semester {subject.semester}</span>
            <span>{subject.teacher ? subject.teacher.name : 'No teacher assigned'}</span>
            <span>{plural(subject.unitCount, 'unit')}</span>
          </p>
        </div>

        <div className="row__bars">
          <div className="row__barline">
            <span>Covered</span>
            <strong>
              {s.coveredTopics} of {plural(s.totalTopics, 'topic')} ({s.coveragePercent}%)
            </strong>
          </div>
          <ProgressBar value={s.coveragePercent} expected={s.expectedPercent} label={`${subject.name} coverage`} />
          {isStudent && (
            <>
              <div className="row__barline">
                <span>Revised</span>
                <strong>
                  {s.revisedTopics} of {s.coveredTopics} covered ({s.revisionPercent}%)
                </strong>
              </div>
              <ProgressBar value={s.revisionPercent} tone="revise" label={`${subject.name} revision`} />
            </>
          )}
        </div>

        <div className="row__status">
          {s.behind ? (
            <span className="chip chip--behind">Behind schedule</span>
          ) : (
            <span className="chip chip--ok">{s.totalTopics === 0 ? 'No topics yet' : 'On track'}</span>
          )}
          {s.behind && (
            <small>
              {plural(s.overdueTopics, 'topic')} overdue, up to {plural(s.maxOverdueDays, 'day')}
            </small>
          )}
        </div>
      </Link>
    </li>
  );
}
