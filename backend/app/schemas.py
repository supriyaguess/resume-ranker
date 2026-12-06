from typing import Literal

from pydantic import BaseModel

Section = Literal["summary", "skills", "experience", "projects"]
Style = Literal["balanced", "keyword_focused", "concise"]
Tone = Literal["formal", "friendly"]
ExportFormat = Literal["docx", "pdf", "txt"]


class Contact(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    links: list[str] = []


class Experience(BaseModel):
    company: str
    role: str
    dates: str = ""
    location: str = ""
    bullets: list[str]


class Education(BaseModel):
    institution: str
    degree: str
    dates: str = ""
    details: str = ""


class Project(BaseModel):
    name: str
    tech: str = ""
    bullets: list[str]


class OtherSection(BaseModel):
    """Anything that isn't a standard section, e.g. Achievements, Awards, Publications."""

    title: str
    items: list[str]


class Resume(BaseModel):
    contact: Contact
    summary: str = ""
    skills: list[str]
    experience: list[Experience]
    education: list[Education]
    projects: list[Project] = []
    certifications: list[str] = []
    other_sections: list[OtherSection] = []


class LLMOutput(BaseModel):
    """What we ask Gemini to return."""

    resume: Resume
    jd_keywords: list[str]
    missing_keywords: list[str]
    changes: list[str]


class AtsCheck(BaseModel):
    label: str
    points: int
    max_points: int
    note: str


class AtsReport(BaseModel):
    score: int
    checks: list[AtsCheck]


class CustomizeResponse(BaseModel):
    resume: Resume
    original_text: str
    customized_text: str
    jd_keywords: list[str]
    matched_keywords: list[str]
    missing_keywords: list[str]
    changes: list[str]
    match_before: int
    match_after: int
    ats: AtsReport
    warnings: list[str]


class CoverLetterRequest(BaseModel):
    jd: str
    resume: Resume
    tone: Tone = "formal"


class CoverLetterResponse(BaseModel):
    cover_letter: str


class DownloadRequest(BaseModel):
    resume: Resume
    format: ExportFormat = "docx"
