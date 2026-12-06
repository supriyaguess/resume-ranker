from typing import get_args

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.config import MAX_JD_CHARS, MIN_JD_CHARS, settings
from app.errors import AppError
from app.ratelimit import rate_limit
from app.schemas import CustomizeResponse, Section, Style
from app.services import llm, parser, scoring
from app.services.exporter import render_text

router = APIRouter(prefix="/api")

ALL_SECTIONS = list(get_args(Section))


def _parse_sections(raw: str) -> list[str]:
    chosen = [s.strip() for s in raw.split(",") if s.strip()]
    if not chosen:
        raise AppError(422, "Select at least one section to customize.")
    unknown = [s for s in chosen if s not in ALL_SECTIONS]
    if unknown:
        raise AppError(422, f"Unknown section: {unknown[0]}")
    return chosen


# plain `def` on purpose: FastAPI runs it in a threadpool, so the blocking
# pdf parsing and Gemini call don't freeze the event loop
@router.post("/customize", response_model=CustomizeResponse, dependencies=[Depends(rate_limit)])
def customize(
    jd: str = Form(...),
    resume: UploadFile = File(...),
    sections: str = Form(",".join(ALL_SECTIONS)),
    style: Style = Form("balanced"),
):
    jd = jd.strip()
    if not jd:
        raise AppError(422, "Please paste the job description.")
    if len(jd) < MIN_JD_CHARS:
        raise AppError(422, f"The job description is too short (minimum {MIN_JD_CHARS} characters).")
    if len(jd) > MAX_JD_CHARS:
        raise AppError(422, f"The job description is too long (maximum {MAX_JD_CHARS} characters).")
    chosen = _parse_sections(sections)

    data = resume.file.read(settings.max_file_bytes + 1)
    if len(data) > settings.max_file_bytes:
        raise AppError(413, f"File is too large. Maximum size is {settings.max_file_mb} MB.")

    original_text = parser.extract_text(resume.filename, data)
    result = llm.customize(jd, original_text, chosen, style)

    customized = result.resume.model_copy(deep=True)  # result may come from the cache, don't edit it
    removed_skills = scoring.drop_ungrounded_skills(customized, original_text)
    customized_text = render_text(customized)

    # keyword bookkeeping is done here, not by the model: every JD keyword ends up
    # either matched or missing, and the model's extra suggestions are added after
    matched = scoring.keyword_hits(customized_text, result.jd_keywords)
    missing = [k for k in result.jd_keywords if k not in matched]
    extras = [k for k in result.missing_keywords if k not in missing and not scoring.keyword_hits(customized_text, [k])]
    missing = list(dict.fromkeys(missing + extras))[:15]

    warnings = scoring.find_unverified_facts(original_text, customized, customized_text)
    if removed_skills:
        warnings.insert(0, "Removed skills that are not in your original resume: " + ", ".join(removed_skills))

    return CustomizeResponse(
        resume=customized,
        original_text=original_text,
        customized_text=customized_text,
        jd_keywords=result.jd_keywords,
        matched_keywords=matched,
        missing_keywords=missing,
        changes=result.changes,
        match_before=scoring.match_score(original_text, result.jd_keywords),
        match_after=scoring.match_score(customized_text, result.jd_keywords),
        ats=scoring.ats_report(customized, customized_text, result.jd_keywords),
        warnings=warnings,
    )
