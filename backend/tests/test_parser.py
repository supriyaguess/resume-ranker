import pytest

from app.errors import AppError
from app.services.parser import extract_text
from tests.conftest import make_docx, make_pdf


def test_reads_pdf():
    text = extract_text("cv.pdf", make_pdf())
    assert "Riya Sharma" in text
    assert "Redis caching" in text


def test_reads_docx():
    text = extract_text("cv.docx", make_docx())
    assert "Riya Sharma" in text
    assert "B.Tech Computer Science" in text


def test_bullets_are_normalised():
    lines = ["●   Built things"] + ["filler line to pass the minimum length " * 2] * 6
    text = extract_text("cv.docx", make_docx(lines))
    assert text.startswith("• Built things")


def test_rejects_unsupported_extension():
    with pytest.raises(AppError) as err:
        extract_text("cv.txt", b"hello")
    assert err.value.status_code == 415


def test_rejects_file_whose_content_does_not_match_extension():
    # a docx renamed to .pdf
    with pytest.raises(AppError) as err:
        extract_text("cv.pdf", make_docx())
    assert err.value.status_code == 415


def test_rejects_empty_or_scanned_pdf():
    with pytest.raises(AppError) as err:
        extract_text("cv.pdf", make_pdf(lines=["hi"]))
    assert err.value.status_code == 422
    assert "scanned" in err.value.message


def test_rejects_corrupted_pdf():
    with pytest.raises(AppError) as err:
        extract_text("cv.pdf", b"%PDF-1.4 this is not really a pdf")
    assert err.value.status_code == 422


def test_pdf_bullet_glyph_codes_become_bullets():
    lines = ["(cid:127) Built backend APIs for the payments team"] * 2 + [
        "Some more resume content so that the text is long enough to pass the minimum length check " * 2
    ]
    text = extract_text("cv.docx", make_docx(lines))
    assert "cid" not in text
    assert text.startswith("• Built backend APIs")


def test_docx_zip_bomb_is_rejected_before_it_is_unpacked():
    import io
    import zipfile

    bomb = io.BytesIO()
    with zipfile.ZipFile(bomb, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", "<Types/>")
        z.writestr("word/document.xml", b"A" * (25 * 1024 * 1024))  # compresses to a few KB
    assert len(bomb.getvalue()) < 100_000

    with pytest.raises(AppError) as err:
        extract_text("cv.docx", bomb.getvalue())
    assert err.value.status_code == 422
    assert "unpacked" in err.value.message


def test_docx_that_is_not_really_a_zip_is_reported_as_corrupted():
    with pytest.raises(AppError) as err:
        extract_text("cv.docx", b"PK\x03\x04 definitely not a zip")
    assert err.value.status_code == 422
