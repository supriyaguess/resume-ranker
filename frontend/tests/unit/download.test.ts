import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { API_URL, downloadResume } from "@/lib/api";
import { resume } from "../fixtures";
import { server } from "../server";

describe("downloadResume", () => {
  const click = vi.fn();

  afterEach(() => vi.restoreAllMocks());

  function stubBrowserDownload() {
    URL.createObjectURL = vi.fn(() => "blob:fake");
    URL.revokeObjectURL = vi.fn();
    const spy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => click());
    return () => spy.mock.contexts[0] as HTMLAnchorElement | undefined;
  }

  it("downloads with a name based on the candidate", async () => {
    const getAnchor = stubBrowserDownload();
    await downloadResume(resume, "pdf");
    expect(getAnchor()?.download).toBe("Riya_Sharma_tailored.pdf");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:fake");
  });

  it("uses a default name when the resume has no name", async () => {
    const getAnchor = stubBrowserDownload();
    await downloadResume({ ...resume, contact: { ...resume.contact, name: "" } }, "docx");
    expect(getAnchor()?.download).toBe("resume_tailored.docx");
  });

  it("throws the backend error and does not save anything", async () => {
    stubBrowserDownload();
    click.mockClear();
    server.use(http.post(`${API_URL}/api/download`, () => HttpResponse.json({ detail: "nope" }, { status: 500 })));
    await expect(downloadResume(resume, "txt")).rejects.toThrow("nope");
    expect(click).not.toHaveBeenCalled();
  });
});
