import io

import pytest
from docx import Document
from fastapi.testclient import TestClient
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app import ratelimit
from app.main import app
from app.schemas import (
    Contact, Education, Experience, LLMOutput, Project, Resume,
)

RESUME_LINES = [
    "Riya Sharma",
    "riya@example.com | +91 98765 43210 | Pune",
    "SUMMARY",
    "Backend developer with experience building web services in Python.",
    "EXPERIENCE",
    "Software Engineer, Acme Corp (2021 - 2024)",
    "• Built backend APIs for the payments team",
    "• Reduced API latency by 35% using Redis caching",
    "SKILLS",
    "Python, FastAPI, PostgreSQL, Redis, Docker",
    "EDUCATION",
    "B.Tech Computer Science, Pune University (2017 - 2021)",
]

JD = (
    "We are hiring a Backend Engineer to design REST APIs in Python and FastAPI. "
    "You will work with PostgreSQL, Redis and Kubernetes, and own CI/CD pipelines. "
    "Experience with payment systems is a plus."
)


def make_pdf(lines=RESUME_LINES) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 800
    for line in lines:
        c.drawString(50, y, line)
        y -= 18
    c.save()
    return buf.getvalue()


def make_docx(lines=RESUME_LINES) -> bytes:
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


@pytest.fixture
def sample_resume() -> Resume:
    return Resume(
        contact=Contact(name="Riya Sharma", email="riya@example.com", phone="+91 98765 43210", location="Pune"),
        summary="Backend developer building REST APIs in Python and FastAPI.",
        skills=["Python", "FastAPI", "PostgreSQL", "Redis", "Docker"],
        experience=[
            Experience(
                company="Acme Corp", role="Software Engineer", dates="2021 - 2024",
                bullets=[
                    "Built REST APIs for the payments team using FastAPI",
                    "Reduced API latency by 35% using Redis caching",
                ],
            )
        ],
        education=[Education(institution="Pune University", degree="B.Tech Computer Science", dates="2017 - 2021")],
        projects=[Project(name="Expense Tracker", tech="Python", bullets=["Tracked monthly spends"])],
    )


@pytest.fixture
def llm_output(sample_resume) -> LLMOutput:
    return LLMOutput(
        resume=sample_resume,
        jd_keywords=["Python", "FastAPI", "REST APIs", "PostgreSQL", "Redis", "Kubernetes", "CI/CD"],
        missing_keywords=["Kubernetes", "CI/CD", "Redis"],
        changes=["Reworded the summary around REST APIs"],
    )


@pytest.fixture(autouse=True)
def fresh_rate_limiter():
    ratelimit.reset()


@pytest.fixture
def client():
    return TestClient(app)
