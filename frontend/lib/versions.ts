import { styleLabel } from "./options";
import type { Version } from "./types";

const KEY = "resume-tailor:versions";
export const MAX_VERSIONS = 10;

export function loadVersions(storage: Storage = localStorage): Version[] {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isValidVersion) : [];
  } catch {
    return [];
  }
}

// storage can hold data from an older build or be edited by hand; one bad entry must not crash the page
function isValidVersion(v: unknown): v is Version {
  const x = v as Version | null;
  return (
    typeof x?.id === "string" &&
    typeof x.n === "number" &&
    typeof x.jd === "string" &&
    typeof x.result?.original_text === "string" &&
    typeof x.result.customized_text === "string" &&
    typeof x.result.match_after === "number" &&
    typeof x.result.match_before === "number" &&
    Array.isArray(x.result.ats?.checks) &&
    Array.isArray(x.result.matched_keywords) &&
    Array.isArray(x.result.missing_keywords) &&
    Array.isArray(x.result.changes) &&
    Array.isArray(x.result.warnings) &&
    Array.isArray(x.result.resume?.skills) &&
    Array.isArray(x.result.resume.experience) &&
    Array.isArray(x.result.resume.education) &&
    Array.isArray(x.result.resume.projects) &&
    Array.isArray(x.result.resume.certifications) &&
    Array.isArray(x.result.resume.contact?.links)
  );
}

export function saveVersions(versions: Version[], storage: Storage = localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(versions.slice(0, MAX_VERSIONS)));
  } catch {
    // storage full or blocked: history is a nice-to-have, so ignore
  }
}

// newest first
export function addVersion(versions: Version[], version: Version): Version[] {
  return [version, ...versions].slice(0, MAX_VERSIONS);
}

export function nextVersionNumber(versions: Version[]): number {
  return Math.max(0, ...versions.map((v) => v.n)) + 1;
}

export function versionLabel(version: Version): string {
  return `V${version.n} · ${styleLabel(version.style)}`;
}
