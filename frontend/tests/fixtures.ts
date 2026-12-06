import type { CustomizeResponse, Resume } from "@/lib/types";

export const JD =
  "We are hiring a Backend Engineer to design REST APIs in Python and FastAPI. " +
  "You will work with PostgreSQL, Redis and Kubernetes, and own CI/CD pipelines.";

export const resume: Resume = {
  contact: { name: "Riya Sharma", email: "riya@example.com", phone: "+91 98765 43210", location: "Pune", links: [] },
  summary: "Backend developer building REST APIs in Python and FastAPI.",
  skills: ["Python", "FastAPI", "PostgreSQL", "Redis", "Docker"],
  experience: [
    {
      company: "Acme Corp",
      role: "Software Engineer",
      dates: "2021 - 2024",
      location: "",
      bullets: ["Built REST APIs for the payments team", "Reduced API latency by 35% using Redis caching"],
    },
  ],
  education: [{ institution: "Pune University", degree: "B.Tech Computer Science", dates: "2017 - 2021", details: "" }],
  projects: [{ name: "Expense Tracker", tech: "Python", bullets: ["Tracked monthly spends"] }],
  certifications: [],
};

export const customizeResult: CustomizeResponse = {
  resume,
  original_text: "SUMMARY\nBackend developer with experience in Python.\n• Built backend APIs",
  customized_text: "SUMMARY\nBackend developer building REST APIs in Python.\n• Built REST APIs",
  jd_keywords: ["Python", "FastAPI", "REST APIs", "Kubernetes"],
  matched_keywords: ["Python", "FastAPI", "REST APIs"],
  missing_keywords: ["Kubernetes"],
  changes: ["Reworded the summary around REST APIs"],
  match_before: 50,
  match_after: 75,
  ats: {
    score: 82,
    checks: [
      { label: "Contact info", points: 10, max_points: 10, note: "Email and phone found" },
      { label: "Keyword coverage", points: 30, max_points: 40, note: "3 of 4 JD keywords found" },
    ],
  },
  warnings: [],
};

export function pdfFile(name = "cv.pdf", size = 2048) {
  return new File([new Uint8Array(size)], name, { type: "application/pdf" });
}
