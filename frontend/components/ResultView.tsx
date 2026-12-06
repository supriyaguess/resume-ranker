"use client";

import { useState } from "react";
import { versionLabel } from "@/lib/versions";
import type { Version } from "@/lib/types";
import ComparePanel from "./ComparePanel";
import CoverLetterPanel from "./CoverLetterPanel";
import DiffView from "./DiffView";
import DownloadMenu from "./DownloadMenu";
import ErrorBanner from "./ErrorBanner";
import InsightsPanel from "./InsightsPanel";
import ResumePreview from "./ResumePreview";

const TABS = [
  { id: "resume", label: "Resume" },
  { id: "diff", label: "Changes" },
  { id: "insights", label: "Scores & keywords" },
  { id: "cover", label: "Cover letter" },
  { id: "compare", label: "Compare" },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface Props {
  versions: Version[];
  activeId: string;
  onSelect: (id: string) => void;
}

export default function ResultView({ versions, activeId, onSelect }: Props) {
  const [tab, setTab] = useState<TabId>("resume");
  const [error, setError] = useState<string | null>(null);
  const active = versions.find((v) => v.id === activeId) ?? versions[0];
  const { result } = active;

  // arrow keys move between tabs, as in the ARIA tabs pattern
  function onTabKeyDown(e: React.KeyboardEvent, current: TabId) {
    const index = TABS.findIndex((x) => x.id === current);
    const target =
      e.key === "ArrowRight" ? index + 1 : e.key === "ArrowLeft" ? index - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
    if (target === null) return;
    e.preventDefault();
    const next = TABS[(target + TABS.length) % TABS.length].id;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <section aria-label="Result" className="space-y-4">
      {versions.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Versions">
          {versions.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={v.id === active.id}
              onClick={() => onSelect(v.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                v.id === active.id
                  ? "border-accent-700 bg-accent-700 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {versionLabel(v)}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-stone-300">
        <div role="tablist" aria-label="Result sections" className="flex flex-wrap gap-x-5">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              id={`tab-${id}`}
              role="tab"
              type="button"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => onTabKeyDown(e, id)}
              className={`-mb-px border-b-2 pb-2.5 text-sm font-medium ${
                tab === id
                  ? "border-accent-700 text-stone-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="pb-2">
          <DownloadMenu resume={result.resume} onError={setError} />
        </div>
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "resume" && <ResumePreview resume={result.resume} matchedKeywords={result.matched_keywords} />}
        {tab === "diff" && <DiffView original={result.original_text} customized={result.customized_text} />}
        {tab === "insights" && <InsightsPanel result={result} />}
        {tab === "compare" && <ComparePanel current={active} versions={versions} />}
      </div>

      {/* stays mounted (just hidden) so a generated letter survives tab switches; keyed so it never leaks across versions */}
      <div role={tab === "cover" ? "tabpanel" : undefined} id="panel-cover" aria-labelledby="tab-cover" hidden={tab !== "cover"}>
        <CoverLetterPanel key={active.id} jd={active.jd} resume={result.resume} />
      </div>
    </section>
  );
}
