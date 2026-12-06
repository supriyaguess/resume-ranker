import { SECTIONS, STYLES } from "@/lib/options";
import type { Section, Style } from "@/lib/types";

interface Props {
  sections: Section[];
  onSections: (sections: Section[]) => void;
  style: Style;
  onStyle: (style: Style) => void;
  disabled?: boolean;
}

export default function Options({ sections, onSections, style, onStyle, disabled }: Props) {
  function toggle(section: Section) {
    onSections(sections.includes(section) ? sections.filter((s) => s !== section) : [...sections, section]);
  }

  return (
    <div className="space-y-4">
      <fieldset disabled={disabled}>
        <legend className="mb-1.5 text-sm font-semibold text-slate-800">Sections to customize</legend>
        <div className="flex flex-wrap gap-2">
          {SECTIONS.map(({ value, label }) => (
            <label
              key={value}
              className={`cursor-pointer rounded-full border px-3 py-1 text-sm focus-within:ring-2 focus-within:ring-indigo-500 ${
                sections.includes(value)
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={sections.includes(value)}
                onChange={() => toggle(value)}
              />
              {label}
            </label>
          ))}
        </div>
        {sections.length === 0 && <p className="mt-1 text-xs text-red-600">Select at least one section.</p>}
      </fieldset>

      <div>
        <label htmlFor="style" className="mb-1.5 block text-sm font-semibold text-slate-800">
          Style
        </label>
        <select
          id="style"
          value={style}
          disabled={disabled}
          onChange={(e) => onStyle(e.target.value as Style)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-500">{STYLES.find((s) => s.value === style)?.hint}</p>
      </div>
    </div>
  );
}
