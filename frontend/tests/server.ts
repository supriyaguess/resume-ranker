import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { API_URL } from "@/lib/api";
import { customizeResult } from "./fixtures";

export const handlers = [
  http.post(`${API_URL}/api/customize`, () => HttpResponse.json(customizeResult)),
  http.post(`${API_URL}/api/cover-letter`, () => HttpResponse.json({ cover_letter: "Dear Hiring Manager, hello." })),
  http.post(`${API_URL}/api/download`, () => new HttpResponse("file-bytes", { headers: { "Content-Type": "text/plain" } })),
];

export const server = setupServer(...handlers);
