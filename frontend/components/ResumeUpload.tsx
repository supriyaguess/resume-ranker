"use client";

import { useRef, useState } from "react";
import { formatBytes } from "@/lib/format";

interface Props {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string | null;
  disabled?: boolean;
}

export default function ResumeUpload({ file, onChange, error, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function pick(files: FileList | null) {
    if (files?.[0]) onChange(files[0]);
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-slate-800">Resume</span>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) pick(e.dataTransfer.files);
        }}
        className={`rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
          dragging ? "border-indigo-500 bg-indigo-50" : error ? "border-red-400" : "border-slate-300 bg-white"
        }`}
      >
        <input
          ref={inputRef}
          id="resume"
          type="file"
          accept=".pdf,.docx"
          disabled={disabled}
          className="sr-only"
          aria-label="Upload resume"
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = ""; // lets the same file be picked again after removing it
          }}
        />

        {file ? (
          <div className="flex items-center justify-between gap-3 text-left">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
              <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(null)}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Remove
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-600">Drag and drop your resume here, or</p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="mt-2 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              Choose file
            </button>
            <p className="mt-2 text-xs text-slate-500">PDF or DOCX, up to 5 MB</p>
          </>
        )}
      </div>

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
