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
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {versionLabel(v)}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Result sections" className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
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
              className={`rounded-md px-3 py-1 text-sm font-medium ${
                tab === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <DownloadMenu resume={result.resume} onError={setError} />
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
