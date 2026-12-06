import { diffWords } from "diff";

export interface DiffPart {
  value: string;
  added?: boolean;
  removed?: boolean;
}

export function wordDiff(original: string, customized: string): DiffPart[] {
  return diffWords(original, customized);
}

export function diffStats(parts: DiffPart[]) {
  const count = (flag: "added" | "removed") =>
    parts
      .filter((p) => p[flag])
      .reduce((total, p) => total + p.value.split(/\s+/).filter(Boolean).length, 0);
  return { added: count("added"), removed: count("removed") };
}
