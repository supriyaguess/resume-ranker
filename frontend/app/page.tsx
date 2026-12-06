"use client";

import { useEffect, useState } from "react";
import ErrorBanner from "@/components/ErrorBanner";
import JdInput from "@/components/JdInput";
import Options from "@/components/Options";
import ResultView from "@/components/ResultView";
import ResumeUpload from "@/components/ResumeUpload";
import { customizeResume } from "@/lib/api";
import { SECTIONS } from "@/lib/options";
import type { Section, Style, Version } from "@/lib/types";
import { validateFile, validateJd } from "@/lib/validation";
import { addVersion, loadVersions, nextVersionNumber, saveVersions } from "@/lib/versions";

export default function Home() {
  const [jd, setJd] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sections, setSections] = useState<Section[]>(SECTIONS.map((s) => s.value));
  const [style, setStyle] = useState<Style>("balanced");

  const [jdError, setJdError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [versions, setVersions] = useState<Version[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // localStorage only exists in the browser. Reading it in the initial state would make the
  // server and client HTML differ, so history is loaded after mount instead.
  useEffect(() => {
    const saved = loadVersions();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVersions(saved);
    setActiveId(saved[0]?.id ?? null);
  }, []);

  function handleFile(next: File | null) {
    setFile(next);
    setFileError(next ? validateFile(next) : null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setApiError(null);

    const jdProblem = validateJd(jd);
    const fileProblem = validateFile(file);
    setJdError(jdProblem);
    setFileError(fileProblem);
    if (jdProblem || fileProblem || !file || sections.length === 0) return;

    setLoading(true);
    try {
      const result = await customizeResume({ jd: jd.trim(), file, sections, style });
      const version: Version = {
        id: crypto.randomUUID(),
        n: nextVersionNumber(versions),
        createdAt: new Date().toISOString(),
        style,
        sections,
        jd: jd.trim(),
        resumeName: file.name,
        result,
      };
      const next = addVersion(versions, version);
      setVersions(next);
      setActiveId(version.id);
      saveVersions(next);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function clearHistory() {
    setVersions([]);
    setActiveId(null);
    saveVersions([]);
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Resume Tailor</h1>
        <p className="mt-1 text-slate-600">
          Paste a job description, upload your resume, and get a version tailored to the role.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
        <form onSubmit={handleSubmit} noValidate className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <JdInput value={jd} onChange={setJd} error={jdError} disabled={loading} />
          <ResumeUpload file={file} onChange={handleFile} error={fileError} disabled={loading} />
          <Options sections={sections} onSections={setSections} style={style} onStyle={setStyle} disabled={loading} />

          {apiError && <ErrorBanner message={apiError} onClose={() => setApiError(null)} />}

          <button
            type="submit"
            disabled={loading || sections.length === 0}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Tailoring your resume..." : versions.length ? "Generate another version" : "Tailor my resume"}
          </button>
          {loading && (
            <p role="status" className="text-center text-xs text-slate-500">
              This usually takes 5-15 seconds. If the server was idle, the first request can take up to a minute.
            </p>
          )}
        </form>

        <div className="min-w-0">
          {versions.length > 0 && activeId ? (
            <>
              <ResultView versions={versions} activeId={activeId} onSelect={setActiveId} />
              <button type="button" onClick={clearHistory} disabled={loading} className="mt-6 text-xs text-slate-500 underline hover:text-slate-700 disabled:opacity-50">
                Clear saved versions
              </button>
            </>
          ) : (
            <div className="flex h-full min-h-64 items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-slate-500">
              {loading ? "Working on it..." : "Your tailored resume will show up here."}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
