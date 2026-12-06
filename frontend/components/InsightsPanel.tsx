import type { CustomizeResponse } from "@/lib/types";
import ScoreCard from "./ScoreCard";

function Chips({ items, tone }: { items: string[]; tone: "good" | "bad" }) {
  if (items.length === 0) return <p className="text-sm text-slate-500">None</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((k) => (
        <li
          key={k}
          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
            tone === "good" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
          }`}
        >
          {k}
        </li>
      ))}
    </ul>
  );
}

export default function InsightsPanel({ result }: { result: CustomizeResponse }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <ScoreCard label="Job match" value={result.match_after} before={result.match_before} />
        <ScoreCard label="ATS score" value={result.ats.score} />
      </div>

      {result.warnings.length > 0 && (
        <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Please double check</p>
          <ul className="mt-1 list-disc pl-5">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">What changed</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          {result.changes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">Keywords found in your resume</h3>
        <Chips items={result.matched_keywords} tone="good" />
      </section>

      <section>
        <h3 className="mb-1 text-sm font-semibold text-slate-800">Suggested keywords to add</h3>
        <p className="mb-2 text-xs text-slate-500">
          The job asks for these but your resume shows no evidence. Add them only if they are true for you.
        </p>
        <Chips items={result.missing_keywords} tone="bad" />
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">ATS breakdown</h3>
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm">
          {result.ats.checks.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-3 px-3 py-2">
              <div>
                <p className="font-medium text-slate-800">{c.label}</p>
                <p className="text-xs text-slate-500">{c.note}</p>
              </div>
              <span className="shrink-0 font-semibold text-slate-700">
                {c.points}/{c.max_points}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
