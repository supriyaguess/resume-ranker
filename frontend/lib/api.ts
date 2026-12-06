import type { CustomizeResponse, ExportFormat, Resume, Section, Style, Tone } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TIMEOUT_MS = 90_000;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function errorFrom(res: Response): Promise<ApiError> {
  let detail: unknown;
  try {
    detail = (await res.json()).detail;
  } catch {
    // body was not JSON
  }
  if (typeof detail === "string") return new ApiError(detail, res.status);
  // FastAPI sends a list for validation errors, which isn't useful to show as is
  if (Array.isArray(detail)) return new ApiError("Some of the inputs were not valid. Please check and try again.", res.status);
  return new ApiError(`Something went wrong (${res.status}).`, res.status);
}

const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

// the timer covers the whole exchange, including reading the body
async function request<T>(path: string, init: RequestInit, parse: (res: Response) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const timedOut = () => new ApiError("The request took too long. Please try again.", 0);

  try {
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
    } catch (err) {
      if (isAbort(err)) throw timedOut();
      throw new ApiError(
        "Cannot reach the server. If it was idle it may need about 30 seconds to wake up, please try again.",
        0,
      );
    }

    if (!res.ok) throw await errorFrom(res);

    try {
      return await parse(res);
    } catch (err) {
      if (isAbort(err)) throw timedOut();
      throw new ApiError("The server sent an unexpected response. Please try again.", res.status);
    }
  } finally {
    clearTimeout(timer);
  }
}

const jsonInit = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export interface CustomizeParams {
  jd: string;
  file: File;
  sections: Section[];
  style: Style;
}

export async function customizeResume({ jd, file, sections, style }: CustomizeParams): Promise<CustomizeResponse> {
  const form = new FormData();
  form.append("jd", jd.trim());
  form.append("resume", file);
  form.append("sections", sections.join(","));
  form.append("style", style);
  return request("/api/customize", { method: "POST", body: form }, (res) => res.json());
}

export async function generateCoverLetter(jd: string, resume: Resume, tone: Tone): Promise<string> {
  return request("/api/cover-letter", jsonInit({ jd: jd.trim(), resume, tone }), async (res) => {
    const { cover_letter } = await res.json();
    if (typeof cover_letter !== "string") throw new Error("bad body");
    return cover_letter;
  });
}

export async function downloadResume(resume: Resume, format: ExportFormat) {
  const blob = await request("/api/download", jsonInit({ resume, format }), (res) => res.blob());
  const name = (resume.contact.name || "resume").trim().replace(/\s+/g, "_");
  saveBlob(blob, `${name}_tailored.${format}`);
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
