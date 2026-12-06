import { describe, expect, it } from "vitest";
import { diffStats, wordDiff } from "@/lib/diff";

describe("wordDiff", () => {
  it("reports no changes for identical text", () => {
    const parts = wordDiff("same text", "same text");
    expect(parts.every((p) => !p.added && !p.removed)).toBe(true);
    expect(diffStats(parts)).toEqual({ added: 0, removed: 0 });
  });

  it("counts added and removed words", () => {
    const parts = wordDiff("built backend APIs", "built REST APIs quickly");
    expect(diffStats(parts)).toEqual({ added: 2, removed: 1 });
  });

  it("marks the right words", () => {
    const parts = wordDiff("one two three", "one 2 three");
    expect(parts.find((p) => p.removed)?.value.trim()).toBe("two");
    expect(parts.find((p) => p.added)?.value.trim()).toBe("2");
  });

  it("handles empty input", () => {
    expect(diffStats(wordDiff("", "new words here"))).toEqual({ added: 3, removed: 0 });
    expect(diffStats(wordDiff("old words", ""))).toEqual({ added: 0, removed: 2 });
  });
});
