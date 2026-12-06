import { formatBytes } from "./format";

export const MIN_JD_CHARS = 100;
export const MAX_JD_CHARS = 10_000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function validateJd(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return "Please paste the job description.";
  if (trimmed.length < MIN_JD_CHARS) {
    return `The job description is too short. Add ${MIN_JD_CHARS - trimmed.length} more characters.`;
  }
  if (trimmed.length > MAX_JD_CHARS) {
    return `The job description is too long (maximum ${MAX_JD_CHARS.toLocaleString()} characters).`;
  }
  return null;
}

export function validateFile(file: File | null): string | null {
  if (!file) return "Please upload your resume.";
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Only PDF and DOCX files are supported.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) {
    return `File is too large (${formatBytes(file.size)}). Maximum size is ${formatBytes(MAX_FILE_BYTES)}.`;
  }
  return null;
}
