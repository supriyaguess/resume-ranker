import io
import re
import zipfile

import pdfplumber
from docx import Document
from docx.table import Table

from app.config import MAX_PDF_PAGES, MAX_RESUME_CHARS, MIN_RESUME_CHARS
from app.errors import AppError

PDF_MAGIC = b"%PDF"
ZIP_MAGIC = b"PK\x03\x04"  # docx is a zip
MAX_UNZIPPED_BYTES = 20 * 1024 * 1024  # a real resume docx is well under 1 MB unzipped

BULLET_CHARS = "•●▪■◦‣∙·"


def extract_text(filename: str, data: bytes) -> str:
    name = (filename or "").lower()

    if name.endswith(".pdf") and data.startswith(PDF_MAGIC):
        raw = _read_pdf(data)
    elif name.endswith(".docx") and data.startswith(ZIP_MAGIC):
        raw = _read_docx(data)
    else:
        raise AppError(415, "Only PDF and DOCX files are supported.")

    text = _clean(raw)
    if len(text) < MIN_RESUME_CHARS:
        raise AppError(
            422,
            "Could not read enough text from this file. "
            "If it is a scanned/image PDF, please upload a text-based one.",
        )
    return text[:MAX_RESUME_CHARS]


def _read_pdf(data: bytes) -> str:
    try:
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            pages = pdf.pages[:MAX_PDF_PAGES]
            return "\n".join(page.extract_text() or "" for page in pages)
    except Exception:
        raise AppError(422, "This PDF looks corrupted or password protected.")


def _check_not_a_zip_bomb(data: bytes) -> None:
    # the upload limit only covers the compressed size, so look at the unpacked size first
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            unzipped = sum(info.file_size for info in archive.infolist())
    except zipfile.BadZipFile:
        raise AppError(422, "This DOCX file looks corrupted.")
    if unzipped > MAX_UNZIPPED_BYTES:
        raise AppError(422, "This DOCX file is too large once unpacked. Please upload a normal resume.")


def _read_docx(data: bytes) -> str:
    _check_not_a_zip_bomb(data)
    try:
        doc = Document(io.BytesIO(data))
    except Exception:
        raise AppError(422, "This DOCX file looks corrupted.")

    lines = []
    # iter_inner_content keeps paragraphs and tables in document order
    for block in doc.iter_inner_content():
        if isinstance(block, Table):
            for row in block.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    lines.append(" | ".join(dict.fromkeys(cells)))
        else:
            lines.append(block.text)
    return "\n".join(lines)


def _clean(text: str) -> str:
    # pdfplumber prints bullet glyphs from some fonts as "(cid:127)"
    text = re.sub(r"^[ \t]*\(cid:\d+\)[ \t]*", "• ", text, flags=re.MULTILINE)
    text = re.sub(r"\(cid:\d+\)", "", text)
    text = re.sub(f"^[ \t]*[{BULLET_CHARS}][ \t]*", "• ", text, flags=re.MULTILINE)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return "\n".join(line.strip() for line in text.splitlines()).strip()
