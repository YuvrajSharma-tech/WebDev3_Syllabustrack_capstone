// Progress bar drawn with plain CSS (two divs). The optional marker shows the planned pace:
// where the plan says we should be today.
export default function ProgressBar({ value, expected, tone = 'cover', label }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const showMarker = expected > 0 && expected < 100;
  return (
    <div className={`bar bar--${tone}`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="bar__fill" style={{ width: `${v}%` }} />
      {showMarker && <div className="bar__marker" style={{ left: `${expected}%` }} title={`Planned pace: ${expected}%`} />}
    </div>
  );
}
