import { MAX_JD_CHARS, MIN_JD_CHARS } from "@/lib/validation";

interface Props {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  disabled?: boolean;
}

export default function JdInput({ value, onChange, error, disabled }: Props) {
  const length = value.trim().length;
  const tooShort = length > 0 && length < MIN_JD_CHARS;

  return (
    <div>
      <label htmlFor="jd" className="mb-1.5 block text-sm font-semibold text-slate-800">
        Job description
      </label>
      <textarea
        id="jd"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        rows={10}
        placeholder="Paste the full job description here..."
        aria-invalid={!!error}
        aria-describedby="jd-hint"
        className={`w-full resize-y rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-indigo-500 ${
          error ? "border-red-400" : "border-slate-300"
        }`}
      />
      <div id="jd-hint" className="mt-1 flex justify-between text-xs">
        <span className={error ? "text-red-600" : "text-slate-500"}>
          {error ?? `Minimum ${MIN_JD_CHARS} characters`}
        </span>
        <span className={tooShort || length > MAX_JD_CHARS ? "text-amber-600" : "text-slate-500"}>
          {length.toLocaleString()} / {MAX_JD_CHARS.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
