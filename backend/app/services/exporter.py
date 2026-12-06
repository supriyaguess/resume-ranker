import io
from xml.sax.saxutils import escape

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

import re

from app.schemas import Resume

# characters that are illegal in XML (python-docx raises on them)
CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def sanitize(resume: Resume) -> Resume:
    def clean(value):
        if isinstance(value, str):
            return CONTROL_CHARS.sub("", value)
        if isinstance(value, list):
            return [clean(v) for v in value]
        if isinstance(value, dict):
            return {k: clean(v) for k, v in value.items()}
        return value

    return Resume.model_validate(clean(resume.model_dump()))


def _contact_line(resume: Resume) -> str:
    c = resume.contact
    parts = [c.email, c.phone, c.location, *c.links]
    return "  |  ".join(p for p in parts if p)


def _sections(resume: Resume) -> list[tuple[str, list[tuple[str, list[str]]]]]:
    """Resume as (heading, [(title line, bullets)]) so every format renders the same content."""
    out = []
    if resume.summary.strip():
        out.append(("Summary", [(resume.summary.strip(), [])]))
    if resume.skills:
        out.append(("Skills", [(", ".join(resume.skills), [])]))
    if resume.experience:
        items = []
        for e in resume.experience:
            head = f"{e.role}, {e.company}"
            meta = "  |  ".join(p for p in (e.dates, e.location) if p)
            items.append((f"{head}  ({meta})" if meta else head, e.bullets))
        out.append(("Experience", items))
    if resume.projects:
        out.append((
            "Projects",
            [(f"{p.name} ({p.tech})" if p.tech else p.name, p.bullets) for p in resume.projects],
        ))
    if resume.education:
        items = []
        for ed in resume.education:
            line = f"{ed.degree}, {ed.institution}"
            if ed.dates:
                line += f"  ({ed.dates})"
            items.append((line, [ed.details] if ed.details else []))
        out.append(("Education", items))
    if resume.certifications:
        out.append(("Certifications", [(c, []) for c in resume.certifications]))
    for extra in resume.other_sections:
        if extra.items:
            out.append((extra.title, [("", extra.items)]))
    return out


def render_text(resume: Resume) -> str:
    lines = [resume.contact.name.upper(), _contact_line(resume), ""]
    for heading, items in _sections(resume):
        lines.append(heading.upper())
        for title, bullets in items:
            if title:
                lines.append(title)
            lines.extend(f"• {b}" for b in bullets)
        lines.append("")
    return "\n".join(lines).strip() + "\n"


def render_docx(resume: Resume) -> bytes:
    doc = Document()
    section = doc.sections[0]
    section.left_margin = section.right_margin = Inches(0.8)
    section.top_margin = section.bottom_margin = Inches(0.7)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10.5)
    normal.paragraph_format.space_after = Pt(2)

    name = doc.add_paragraph()
    name.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = name.add_run(resume.contact.name)
    run.bold = True
    run.font.size = Pt(20)

    contact = doc.add_paragraph(_contact_line(resume))
    contact.alignment = WD_ALIGN_PARAGRAPH.CENTER

    for heading, items in _sections(resume):
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(10)
        r = h.add_run(heading.upper())
        r.bold = True
        r.font.size = Pt(11.5)
        _bottom_border(h)

        for title, bullets in items:
            if title:
                p = doc.add_paragraph()
                # headings of roles/projects are bold, plain paragraphs (summary, skills) are not
                p.add_run(title).bold = bool(bullets) or heading in ("Experience", "Education")
            for b in bullets:
                doc.add_paragraph(b, style="List Bullet")

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _bottom_border(paragraph):
    pPr = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    for attr, value in (("w:val", "single"), ("w:sz", "6"), ("w:space", "1"), ("w:color", "888888")):
        bottom.set(qn(attr), value)
    borders.append(bottom)
    pPr.append(borders)


def render_pdf(resume: Resume) -> bytes:
    base = ParagraphStyle("base", fontName="Helvetica", fontSize=10, leading=13.5)
    title = ParagraphStyle("name", parent=base, fontName="Helvetica-Bold", fontSize=20, leading=24, alignment=1)
    contact = ParagraphStyle("contact", parent=base, alignment=1, textColor="#444444")
    heading = ParagraphStyle("h", parent=base, fontName="Helvetica-Bold", fontSize=11, spaceBefore=10, spaceAfter=2)
    bold = ParagraphStyle("bold", parent=base, fontName="Helvetica-Bold", spaceBefore=4)
    bullet = ParagraphStyle("bullet", parent=base, leftIndent=14, bulletIndent=4)

    story = [
        Paragraph(escape(resume.contact.name), title),
        Paragraph(escape(_contact_line(resume)), contact),
    ]
    for head, items in _sections(resume):
        story.append(Paragraph(escape(head.upper()), heading))
        story.append(HRFlowable(width="100%", thickness=0.6, color="#888888", spaceAfter=3))
        for line, bullets in items:
            use_bold = bool(bullets) or head in ("Experience", "Education")
            if line:
                story.append(Paragraph(escape(line), bold if use_bold else base))
            for b in bullets:
                story.append(Paragraph(escape(b), bullet, bulletText="•"))
        story.append(Spacer(1, 2))

    buf = io.BytesIO()
    SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
        title=resume.contact.name or "Resume",
    ).build(story)
    return buf.getvalue()
