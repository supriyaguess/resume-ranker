"use client";

import { useState } from "react";
import { versionLabel } from "@/lib/versions";
import type { Version } from "@/lib/types";
import ResumePreview from "./ResumePreview";

export default function ComparePanel({ current, versions }: { current: Version; versions: Version[] }) {
  const others = versions.filter((v) => v.id !== current.id);
  const [otherId, setOtherId] = useState(others[0]?.id ?? "");
  const other = others.find((v) => v.id === otherId) ?? others[0];

  if (!other) {
    return <p className="text-sm text-stone-600">Generate another version (try a different style) to compare them here.</p>;
  }

  const columns = [current, other];
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor="compare-with" className="text-stone-600">
          Compare with
        </label>
        <select
          id="compare-with"
          value={other.id}
          onChange={(e) => setOtherId(e.target.value)}
          className="rounded-md border border-stone-300 bg-white px-2 py-1"
        >
          {others.map((v) => (
            <option key={v.id} value={v.id}>
              {versionLabel(v)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 2xl:grid-cols-2">
        {columns.map((v) => (
          <div key={v.id} data-testid="compare-column">
            <p className="mb-2 text-sm font-semibold text-stone-800">
              {versionLabel(v)}
              <span className="ml-2 font-normal text-stone-500">
                Match {v.result.match_after}% · ATS {v.result.ats.score}
              </span>
            </p>
            <ResumePreview resume={v.result.resume} matchedKeywords={v.result.matched_keywords} />
          </div>
        ))}
      </div>
    </div>
  );
}
