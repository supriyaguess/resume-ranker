"use client";

import { useState } from "react";
import { generateCoverLetter, saveBlob } from "@/lib/api";
import { TONES } from "@/lib/options";
import type { Resume, Tone } from "@/lib/types";
import ErrorBanner from "./ErrorBanner";

export default function CoverLetterPanel({ jd, resume }: { jd: string; resume: Resume }) {
  const [tone, setTone] = useState<Tone>("formal");
  const [letter, setLetter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      setLetter(await generateCoverLetter(jd, resume, tone));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the cover letter.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Could not copy automatically. Select the text and copy it manually.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="tone" className="text-sm text-stone-600">
          Tone
        </label>
        <select
          id="tone"
          value={tone}
          onChange={(e) => setTone(e.target.value as Tone)}
          className="rounded-md border border-stone-300 bg-white px-2 py-1 text-sm"
        >
          {TONES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={generate}
          disabled={loading}
          className="rounded-md bg-accent-700 px-3 py-1 text-sm font-medium text-white hover:bg-accent-500 disabled:opacity-50"
        >
          {loading ? "Writing..." : letter ? "Regenerate" : "Generate cover letter"}
        </button>
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

      {letter && (
        <>
          <textarea
            aria-label="Cover letter text"
            value={letter}
            onChange={(e) => setLetter(e.target.value)}
            rows={14}
            className="w-full rounded-lg border border-stone-200 bg-white p-4 text-sm leading-relaxed text-stone-800"
          />
          <div className="flex gap-2">
            <button type="button" onClick={copy} className="rounded-md border border-stone-300 bg-white px-3 py-1 text-sm">
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() => saveBlob(new Blob([letter], { type: "text/plain" }), "cover_letter.txt")}
              className="rounded-md border border-stone-300 bg-white px-3 py-1 text-sm"
            >
              Download .txt
            </button>
          </div>
        </>
      )}
    </div>
  );
}
