import io

from docx import Document

from app.services.exporter import render_docx, render_pdf, render_text


def test_text_has_all_sections(sample_resume):
    text = render_text(sample_resume)
    for heading in ("SUMMARY", "SKILLS", "EXPERIENCE", "PROJECTS", "EDUCATION"):
        assert heading in text
    assert "• Reduced API latency by 35% using Redis caching" in text
    assert text.startswith("Riya Sharma")  # same case as the original, so the diff view stays quiet


def test_empty_sections_are_skipped(sample_resume):
    sample_resume.projects = []
    sample_resume.summary = ""
    text = render_text(sample_resume)
    assert "PROJECTS" not in text
    assert "SUMMARY" not in text


def test_docx_is_valid_and_contains_content(sample_resume):
    doc = Document(io.BytesIO(render_docx(sample_resume)))
    body = "\n".join(p.text for p in doc.paragraphs)
    assert "Riya Sharma" in body
    assert "Reduced API latency by 35% using Redis caching" in body


def test_pdf_is_valid(sample_resume):
    pdf = render_pdf(sample_resume)
    assert pdf.startswith(b"%PDF")
    assert len(pdf) > 1000


def test_special_characters_do_not_break_pdf(sample_resume):
    sample_resume.experience[0].bullets.append("Cut costs <20% & improved R&D flow")
    assert render_pdf(sample_resume).startswith(b"%PDF")
