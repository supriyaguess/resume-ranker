export type Section = "summary" | "skills" | "experience" | "projects";
export type Style = "balanced" | "keyword_focused" | "concise";
export type Tone = "formal" | "friendly";
export type ExportFormat = "docx" | "pdf" | "txt";

export interface Contact {
  name: string;
  email: string;
  phone: string;
  location: string;
  links: string[];
}

export interface Experience {
  company: string;
  role: string;
  dates: string;
  location: string;
  bullets: string[];
}

export interface Education {
  institution: string;
  degree: string;
  dates: string;
  details: string;
}

export interface Project {
  name: string;
  tech: string;
  bullets: string[];
}

export interface OtherSection {
  title: string;
  items: string[];
}

export interface Resume {
  contact: Contact;
  summary: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
  projects: Project[];
  certifications: string[];
  other_sections?: OtherSection[]; // optional: versions saved by older builds don't have it
}

export interface AtsCheck {
  label: string;
  points: number;
  max_points: number;
  note: string;
}

export interface CustomizeResponse {
  resume: Resume;
  original_text: string;
  customized_text: string;
  jd_keywords: string[];
  matched_keywords: string[];
  missing_keywords: string[];
  changes: string[];
  match_before: number;
  match_after: number;
  ats: { score: number; checks: AtsCheck[] };
  warnings: string[];
}

export interface Version {
  id: string;
  n: number; // 1-based, never reused, so labels stay stable when old versions drop off
  createdAt: string;
  style: Style;
  sections: Section[];
  jd: string;
  resumeName: string;
  result: CustomizeResponse;
}
