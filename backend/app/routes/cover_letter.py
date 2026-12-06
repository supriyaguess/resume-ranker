from fastapi import APIRouter, Depends

from app.config import MAX_JD_CHARS, MIN_JD_CHARS
from app.errors import AppError
from app.ratelimit import rate_limit
from app.schemas import CoverLetterRequest, CoverLetterResponse
from app.services import llm
from app.services.exporter import render_text

router = APIRouter(prefix="/api")


@router.post("/cover-letter", response_model=CoverLetterResponse, dependencies=[Depends(rate_limit)])
def cover_letter(body: CoverLetterRequest):
    jd = body.jd.strip()
    if not MIN_JD_CHARS <= len(jd) <= MAX_JD_CHARS:
        raise AppError(422, "The job description length is not valid.")
    text = llm.cover_letter(jd, render_text(body.resume), body.tone)
    return CoverLetterResponse(cover_letter=text)
