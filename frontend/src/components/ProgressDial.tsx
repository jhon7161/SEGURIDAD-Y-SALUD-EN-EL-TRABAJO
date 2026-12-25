/** The visible number also supplies the accessible text. Never round a compliance score here. */
export function ProgressDial({ value }: { value: number }) {
  const fill = Math.min(100, Math.max(0, value));
  return (
    <span className="progress-dial">
      <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" strokeWidth="8">
        <circle cx="50" cy="50" r="44" stroke="currentColor" opacity=".14" />
        {fill > 0 && (
          <circle
            cx="50"
            cy="50"
            r="44"
            stroke="currentColor"
            pathLength="100"
            strokeDasharray={fill + ' 100'}
            transform="rotate(-90 50 50)"
            strokeLinecap="round"
          />
        )}
      </svg>
      <strong>{value}%</strong>
    </span>
  );
}
