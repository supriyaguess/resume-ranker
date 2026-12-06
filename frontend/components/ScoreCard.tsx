interface Props {
  label: string;
  value: number;
  before?: number;
}

const RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function colorFor(value: number) {
  if (value >= 75) return "#16a34a";
  if (value >= 50) return "#d97706";
  return "#dc2626";
}

export default function ScoreCard({ label, value: rawValue, before }: Props) {
  const value = Math.min(100, Math.max(0, Math.round(rawValue) || 0));
  const delta = before === undefined ? null : value - before;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`${label}: ${value}%`}>
        <circle cx="42" cy="42" r={RADIUS} fill="none" stroke="#e2e8f0" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r={RADIUS}
          fill="none"
          stroke={colorFor(value)}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - value / 100)}
          transform="rotate(-90 42 42)"
        />
        <text x="42" y="47" textAnchor="middle" className="fill-slate-900 text-lg font-bold">
          {value}
        </text>
      </svg>
      <div>
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        {before !== undefined && (
          <p className="text-xs text-slate-500">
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
