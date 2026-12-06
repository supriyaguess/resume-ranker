import type { Section, Style, Tone } from "./types";

export const SECTIONS: { value: Section; label: string }[] = [
  { value: "summary", label: "Summary" },
  { value: "skills", label: "Skills" },
  { value: "experience", label: "Experience" },
  { value: "projects", label: "Projects" },
];

export const STYLES: { value: Style; label: string; hint: string }[] = [
  { value: "balanced", label: "Balanced", hint: "Readable and keyword-aware" },
  { value: "keyword_focused", label: "Keyword focused", hint: "Mirror the JD wording as much as possible" },
  { value: "concise", label: "Concise", hint: "Shorter summary and fewer bullets" },
];

export const TONES: { value: Tone; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "friendly", label: "Friendly" },
];

export const styleLabel = (style: Style) => STYLES.find((s) => s.value === style)?.label ?? style;
