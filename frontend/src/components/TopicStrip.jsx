// One small cell per topic (in planned order), coloured by status.
export default function TopicStrip({ topics }) {
  return (
    <div className="strip" aria-hidden="true">
      {topics.map((t) => (
        <span key={t._id} className={`strip__cell strip__cell--${t.status}`} title={`${t.title}: ${t.status}`} />
      ))}
    </div>
  );
}
