const LABELS = {
  covered: 'Covered',
  late: 'Covered late',
  overdue: 'Overdue',
  upcoming: 'Upcoming',
};

export default function StatusBadge({ status }) {
  return <span className={`badge badge--${status}`}>{LABELS[status] || status}</span>;
}
