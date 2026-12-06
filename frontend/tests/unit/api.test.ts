// @vitest-environment node
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, API_URL, customizeResume, generateCoverLetter } from "@/lib/api";
import { JD, customizeResult, pdfFile, resume } from "../fixtures";
import { server } from "../server";

describe("customizeResume", () => {
  it("sends the JD, file, sections and style as multipart form data", async () => {
    let form: FormData | undefined;
    server.use(
      http.post(`${API_URL}/api/customize`, async ({ request }) => {
        form = await request.formData();
        return HttpResponse.json(customizeResult);
      }),
    );

    const result = await customizeResume({
      jd: `  ${JD}  `,
      file: pdfFile("cv.pdf"),
      sections: ["summary", "skills"],
      style: "concise",
    });

    expect(result.match_after).toBe(75);
    expect(form?.get("jd")).toBe(JD);
    expect(form?.get("sections")).toBe("summary,skills");
    expect(form?.get("style")).toBe("concise");
    expect((form?.get("resume") as File).name).toBe("cv.pdf");
  });

  it("surfaces the backend's error message", async () => {
    server.use(
      http.post(`${API_URL}/api/customize`, () =>
        HttpResponse.json({ detail: "File is too large. Maximum size is 5 MB." }, { status: 413 }),
      ),
    );
    const err = await customizeResume({ jd: JD, file: pdfFile(), sections: ["summary"], style: "balanced" }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("File is too large. Maximum size is 5 MB.");
    expect(err.status).toBe(413);
  });

  it("falls back to a generic message when the error body is not JSON", async () => {
    server.use(http.post(`${API_URL}/api/customize`, () => new HttpResponse("<html>Bad gateway</html>", { status: 502 })));
    await expect(
      customizeResume({ jd: JD, file: pdfFile(), sections: ["summary"], style: "balanced" }),
    ).rejects.toThrow("Something went wrong (502).");
  });

  it("explains network failures in plain words", async () => {
    server.use(http.post(`${API_URL}/api/customize`, () => HttpResponse.error()));
    await expect(
      customizeResume({ jd: JD, file: pdfFile(), sections: ["summary"], style: "balanced" }),
    ).rejects.toThrow(/Cannot reach the server/);
  });

  it("reports a timeout when the request is aborted", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new DOMException("aborted", "AbortError"));
    await expect(
      customizeResume({ jd: JD, file: pdfFile(), sections: ["summary"], style: "balanced" }),
    ).rejects.toThrow(/took too long/);
  });
});

describe("generateCoverLetter", () => {
  it("posts JSON and returns the letter text", async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post(`${API_URL}/api/cover-letter`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ cover_letter: "Hello there" });
      }),
    );
    expect(await generateCoverLetter(` ${JD} `, resume, "friendly")).toBe("Hello there");
    expect(body.tone).toBe("friendly");
    expect(body.jd).toBe(JD);
  });
});

describe("response edge cases", () => {
  afterEach(() => vi.useRealTimers());

  const run = () => customizeResume({ jd: JD, file: pdfFile(), sections: ["summary"], style: "balanced" });

  it("turns FastAPI's list-style validation errors into a readable message", async () => {
    server.use(
      http.post(`${API_URL}/api/customize`, () =>
        HttpResponse.json({ detail: [{ loc: ["body", "jd"], msg: "field required" }] }, { status: 422 }),
      ),
    );
    await expect(run()).rejects.toThrow(/inputs were not valid/);
  });

  it("does not show a raw SyntaxError when a 200 response is not JSON", async () => {
    server.use(http.post(`${API_URL}/api/customize`, () => new HttpResponse("<html>proxy page</html>", { status: 200 })));
    const err = await run().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toMatch(/unexpected response/);
  });

  it("rejects a cover letter response without the letter", async () => {
    server.use(http.post(`${API_URL}/api/cover-letter`, () => HttpResponse.json({ nope: true })));
    await expect(generateCoverLetter(JD, resume, "formal")).rejects.toThrow(/unexpected response/);
  });

  it("times out after 90 seconds even if the server never answers", async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );
    const pending = run().catch((e) => e);
    await vi.advanceTimersByTimeAsync(89_000);
    let settled = false;
    pending.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(2_000);
    expect((await pending).message).toMatch(/took too long/);
  });

  it("times out if the body stalls after the headers arrived", async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (_url, init) =>
        ({
          ok: true,
          status: 200,
          json: () =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
            }),
        }) as unknown as Response,
    );
    const pending = run().catch((e) => e);
    await vi.advanceTimersByTimeAsync(91_000);
    expect((await pending).message).toMatch(/took too long/);
  });
});
