import { beforeEach, describe, expect, it } from "vitest";
import type { Version } from "@/lib/types";
import { MAX_VERSIONS, addVersion, loadVersions, nextVersionNumber, saveVersions, versionLabel } from "@/lib/versions";
import { JD, customizeResult } from "../fixtures";

const make = (id: string, style: Version["style"] = "balanced", n = 1): Version => ({
  id,
  n,
  createdAt: "2026-01-01T00:00:00Z",
  style,
  sections: ["summary"],
  jd: JD,
  resumeName: "cv.pdf",
  result: customizeResult,
});

describe("versions history", () => {
  beforeEach(() => localStorage.clear());

  it("returns an empty list when nothing is stored", () => {
    expect(loadVersions()).toEqual([]);
  });

  it("round-trips through localStorage", () => {
    saveVersions([make("a"), make("b")]);
    expect(loadVersions().map((v) => v.id)).toEqual(["a", "b"]);
  });

  it("survives corrupted storage", () => {
    localStorage.setItem("resume-tailor:versions", "{not json");
    expect(loadVersions()).toEqual([]);
    localStorage.setItem("resume-tailor:versions", '{"a":1}');
    expect(loadVersions()).toEqual([]);
  });

  it("puts the newest version first", () => {
    expect(addVersion([make("old")], make("new")).map((v) => v.id)).toEqual(["new", "old"]);
  });

  it("keeps only the most recent versions", () => {
    let list: Version[] = [];
    for (let i = 0; i < MAX_VERSIONS + 3; i++) list = addVersion(list, make(String(i)));
    expect(list).toHaveLength(MAX_VERSIONS);
    expect(list[0].id).toBe(String(MAX_VERSIONS + 2));
  });

  it("labels versions by their own number", () => {
    expect(versionLabel(make("a", "balanced", 1))).toBe("V1 · Balanced");
    expect(versionLabel(make("b", "keyword_focused", 2))).toBe("V2 · Keyword focused");
    expect(versionLabel(make("c", "concise", 3))).toBe("V3 · Concise");
  });

  it("keeps numbers stable once old versions drop off the list", () => {
    let list: Version[] = [];
    for (let i = 0; i < MAX_VERSIONS + 2; i++) list = addVersion(list, make(String(i), "balanced", nextVersionNumber(list)));
    expect(list).toHaveLength(MAX_VERSIONS);
    expect(versionLabel(list[0])).toBe(`V${MAX_VERSIONS + 2} · Balanced`);
    expect(versionLabel(list[list.length - 1])).toBe("V3 · Balanced");
  });

  it("starts numbering at 1 and continues from the highest number", () => {
    expect(nextVersionNumber([])).toBe(1);
    expect(nextVersionNumber([make("a", "balanced", 4), make("b", "balanced", 2)])).toBe(5);
  });

  it("drops stored entries that are incomplete or from an older format", () => {
    const good = make("good", "balanced", 1);
    const noResult = { id: "x", n: 2, jd: "jd" };
    const noN = { ...make("old"), n: undefined };
    const brokenResume = { ...make("broken", "balanced", 3), result: { ...customizeResult, resume: { contact: {} } } };
    localStorage.setItem("resume-tailor:versions", JSON.stringify([good, noResult, null, 42, noN, brokenResume]));
    expect(loadVersions().map((v) => v.id)).toEqual(["good"]);
  });
});
