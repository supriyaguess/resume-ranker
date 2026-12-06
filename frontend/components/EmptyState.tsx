const POINTS = [
  { title: "A tailored resume", text: "Summary, skills and bullets reworded for the role. Nothing gets invented." },
  { title: "Match and ATS scores", text: "Estimates with a breakdown, so you can see what to fix." },
  { title: "What changed", text: "A word-by-word comparison against your original." },
  { title: "Cover letter and download", text: "DOCX, PDF or plain text, whichever the application wants." },
];

export default function EmptyState({ loading }: { loading: boolean }) {
  return (
    <div className="rounded-lg border border-stone-300/80 bg-white/60 p-6 sm:p-8">
      <p className="font-display text-2xl text-stone-900">
        {loading ? "Working on it..." : "Your tailored resume will show up here."}
      </p>
      <p className="mt-1 text-sm text-stone-600">This is what you get after one run:</p>

      <ul className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {POINTS.map((point) => (
          <li key={point.title} className="border-l-2 border-accent-200 pl-4">
            <p className="text-sm font-semibold text-stone-900">{point.title}</p>
            <p className="mt-0.5 text-sm text-stone-600">{point.text}</p>
          </li>
        ))}
      </ul>

      {/* purely decorative outline of a resume page */}
      <div aria-hidden className="mt-8 rounded-lg bg-stone-200/70 p-4 sm:p-6">
        <div className="mx-auto max-w-md space-y-2.5 rounded-sm bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.08),0_10px_30px_rgba(0,0,0,0.07)]">
          <div className="mx-auto h-3 w-32 rounded bg-stone-300" />
          <div className="mx-auto h-1.5 w-44 rounded bg-stone-200" />
          <div className="pt-3">
            <div className="h-1.5 w-16 rounded bg-accent-200" />
            <div className="mt-2 h-1.5 w-full rounded bg-stone-200" />
            <div className="mt-1.5 h-1.5 w-11/12 rounded bg-stone-200" />
          </div>
          <div className="pt-2">
            <div className="h-1.5 w-20 rounded bg-accent-200" />
            <div className="mt-2 flex gap-1.5">
              <div className="h-4 w-12 rounded bg-accent-100" />
              <div className="h-4 w-16 rounded bg-accent-100" />
              <div className="h-4 w-10 rounded bg-stone-200" />
            </div>
          </div>
          <div className="pt-2">
            <div className="h-1.5 w-24 rounded bg-accent-200" />
            <div className="mt-2 h-1.5 w-full rounded bg-stone-200" />
            <div className="mt-1.5 h-1.5 w-10/12 rounded bg-stone-200" />
            <div className="mt-1.5 h-1.5 w-9/12 rounded bg-stone-200" />
          </div>
        </div>
      </div>
    </div>
  );
}
