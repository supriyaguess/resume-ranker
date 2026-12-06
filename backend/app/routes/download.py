import re

from fastapi import APIRouter, Response

from app.schemas import DownloadRequest
from app.services import exporter

router = APIRouter(prefix="/api")

MEDIA_TYPES = {
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pdf": "application/pdf",
    "txt": "text/plain; charset=utf-8",
}


@router.post("/download")
def download(body: DownloadRequest):
    resume = exporter.sanitize(body.resume)
    if body.format == "docx":
        content = exporter.render_docx(resume)
    elif body.format == "pdf":
        content = exporter.render_pdf(resume)
    else:
        content = exporter.render_text(resume).encode()

    # header values must be latin-1 and free of quotes/newlines, so keep it plain ASCII
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", resume.contact.name).strip("._")[:50] or "resume"
    filename = f"{name}_tailored"
    return Response(
        content=content,
        media_type=MEDIA_TYPES[body.format],
        headers={"Content-Disposition": f'attachment; filename="{filename}.{body.format}"'},
    )
