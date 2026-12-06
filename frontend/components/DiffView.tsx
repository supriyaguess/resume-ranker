import { diffStats, wordDiff } from "@/lib/diff";

export default function DiffView({ original, customized }: { original: string; customized: string }) {
  const parts = wordDiff(original, customized);
  const { added, removed } = diffStats(parts);

  return (
    <div>
      <p className="mb-3 text-sm text-stone-600">
        <span className="rounded bg-green-100 px-1.5 py-0.5 text-green-800">+{added} words added</span>{" "}
        <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800">-{removed} words removed</span>
      </p>
      <pre
        data-testid="diff"
        className="whitespace-pre-wrap break-words rounded-lg border border-stone-200 bg-white p-4 font-sans text-sm leading-relaxed text-stone-800"
      >
        {parts.map((part, i) =>
          part.added ? (
            <ins key={i} className="bg-green-100 text-green-900 no-underline">
              {part.value}
            </ins>
          ) : part.removed ? (
            <del key={i} className="bg-red-100 text-red-800">
              {part.value}
            </del>
          ) : (
            <span key={i}>{part.value}</span>
          ),
        )}
      </pre>
    </div>
  );
}
