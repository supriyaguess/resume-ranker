"use client";

import { useState } from "react";
import { downloadResume } from "@/lib/api";
import type { ExportFormat, Resume } from "@/lib/types";

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "docx", label: "DOCX" },
  { value: "pdf", label: "PDF" },
  { value: "txt", label: "TXT" },
];

export default function DownloadMenu({ resume, onError }: { resume: Resume; onError: (message: string) => void }) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  async function handle(format: ExportFormat) {
    setBusy(format);
    try {
      await downloadResume(resume, format);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-600">Download:</span>
      {FORMATS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          disabled={busy !== null}
          onClick={() => handle(value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {busy === value ? "..." : label}
        </button>
      ))}
    </div>
  );
}
