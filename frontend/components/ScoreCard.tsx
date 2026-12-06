interface Props {
  label: string;
  value: number;
  before?: number;
}

const RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function colorFor(value: number) {
  if (value >= 75) return "#1c5d40";
  if (value >= 50) return "#b45309";
  return "#b42318";
}

export default function ScoreCard({ label, value: rawValue, before }: Props) {
  const value = Math.min(100, Math.max(0, Math.round(rawValue) || 0));
  const delta = before === undefined ? null : value - before;

  return (
    <div className="flex items-center gap-4 rounded-lg border border-stone-300/80 bg-white p-4">
      <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`${label}: ${value}%`}>
        <circle cx="42" cy="42" r={RADIUS} fill="none" stroke="#e7e5e4" strokeWidth="7" />
        <circle
          cx="42"
          cy="42"
          r={RADIUS}
          fill="none"
          stroke={colorFor(value)}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - value / 100)}
          transform="rotate(-90 42 42)"
        />
        <text x="42" y="47" textAnchor="middle" className="fill-stone-900 font-display text-2xl font-semibold">
          {value}
        </text>
      </svg>
      <div>
        <p className="text-sm font-semibold text-stone-800">{label}</p>
        {before !== undefined && (
          <p className="text-xs text-stone-500">
            was {before}%{" "}
            {delta !== null && delta !== 0 && (
              <span className={delta > 0 ? "font-semibold text-green-600" : "font-semibold text-red-600"}>
                ({delta > 0 ? "+" : ""}
                {delta})
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
