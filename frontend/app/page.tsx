"use client";

import { useEffect, useState } from "react";
import EmptyState from "@/components/EmptyState";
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
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <section className="mb-10 max-w-3xl">
        <h1 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-stone-900 sm:text-5xl">
          Your resume, reworded for the job you want.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-stone-700">
          Paste a job description and upload your resume. You get a tailored version to download, with a match score
          and a list of what was changed.
        </p>
        <ol className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm text-stone-700">
          {["Paste the job description", "Upload your resume", "Review and download"].map((step, i) => (
            <li key={step} className="flex items-center gap-2.5">
              <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-accent-100 text-xs font-semibold text-accent-800">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-[420px_1fr]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5 rounded-lg border border-stone-300/80 bg-white p-5 lg:sticky lg:top-6"
        >
          <JdInput value={jd} onChange={setJd} error={jdError} disabled={loading} />
          <ResumeUpload file={file} onChange={handleFile} error={fileError} disabled={loading} />
          <Options sections={sections} onSections={setSections} style={style} onStyle={setStyle} disabled={loading} />

          {apiError && <ErrorBanner message={apiError} onClose={() => setApiError(null)} />}

          <button
            type="submit"
            disabled={loading || sections.length === 0}
            className="w-full rounded-md bg-accent-700 px-4 py-3 text-sm font-semibold text-white hover:bg-accent-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Tailoring your resume..." : versions.length ? "Generate another version" : "Tailor my resume"}
          </button>
          {loading && (
            <p role="status" className="text-center text-xs text-stone-600">
              This usually takes 5-15 seconds. If the server was idle, the first request can take up to a minute.
            </p>
          )}
        </form>

        <div className="min-w-0">
          {versions.length > 0 && activeId ? (
            <>
              <ResultView versions={versions} activeId={activeId} onSelect={setActiveId} />
              <button
                type="button"
                onClick={clearHistory}
                disabled={loading}
                className="mt-6 text-xs text-stone-600 underline hover:text-stone-900 disabled:opacity-50"
              >
                Clear saved versions
              </button>
            </>
          ) : (
            <EmptyState loading={loading} />
          )}
        </div>
      </div>
    </main>
  );
}
