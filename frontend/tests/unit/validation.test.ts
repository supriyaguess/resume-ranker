import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, MAX_JD_CHARS, MIN_JD_CHARS, validateFile, validateJd } from "@/lib/validation";
import { pdfFile } from "../fixtures";

describe("validateJd", () => {
  it("rejects empty and whitespace-only text", () => {
    expect(validateJd("")).toMatch(/paste/i);
    expect(validateJd("     \n ")).toMatch(/paste/i);
  });

  it("tells the user how many characters are missing", () => {
    expect(validateJd("a".repeat(MIN_JD_CHARS - 10))).toMatch(/10 more characters/);
  });

  it("measures length after trimming", () => {
    expect(validateJd("   " + "a".repeat(MIN_JD_CHARS - 1) + "   ")).not.toBeNull();
  });

  it("accepts the minimum and maximum lengths", () => {
    expect(validateJd("a".repeat(MIN_JD_CHARS))).toBeNull();
    expect(validateJd("a".repeat(MAX_JD_CHARS))).toBeNull();
  });

  it("rejects text over the maximum", () => {
    expect(validateJd("a".repeat(MAX_JD_CHARS + 1))).toMatch(/too long/);
  });
});

describe("validateFile", () => {
  it("requires a file", () => {
    expect(validateFile(null)).toMatch(/upload/i);
  });

  it("accepts pdf and docx in any letter case", () => {
    expect(validateFile(pdfFile("cv.pdf"))).toBeNull();
    expect(validateFile(pdfFile("CV.DOCX"))).toBeNull();
  });

  it.each(["cv.txt", "cv.doc", "cv.png", "cv"])("rejects %s", (name) => {
    expect(validateFile(pdfFile(name))).toMatch(/PDF and DOCX/);
  });

  it("rejects empty files", () => {
    expect(validateFile(pdfFile("cv.pdf", 0))).toMatch(/empty/);
  });

  it("rejects files over 5 MB but accepts exactly 5 MB", () => {
    expect(validateFile(pdfFile("cv.pdf", MAX_FILE_BYTES + 1))).toMatch(/too large/);
    expect(validateFile(pdfFile("cv.pdf", MAX_FILE_BYTES))).toBeNull();
  });
});
