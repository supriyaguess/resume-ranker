import hashlib
import logging
import threading
import time
from collections import OrderedDict

from google import genai
from google.genai import errors, types

from app.config import settings
from app.errors import AppError
from app.prompts import (
    COVER_LETTER_SYSTEM,
    CUSTOMIZE_SYSTEM,
    build_cover_letter_prompt,
    build_customize_prompt,
)
from app.schemas import LLMOutput

log = logging.getLogger(__name__)

RETRY_CODES = {429, 500, 503}
RETRY_DELAYS = (1, 3)  # seconds, so at most 3 attempts
REQUEST_TIMEOUT_MS = 60_000

# The free tier has tight rate limits, so identical requests are served from memory.
_cache: OrderedDict[str, LLMOutput] = OrderedDict()
CACHE_SIZE = 32
_cache_lock = threading.Lock()  # routes run in a threadpool

_client: genai.Client | None = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        if not settings.gemini_api_key:
            raise AppError(500, "Server is not configured with a Gemini API key.")
        _client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS),
        )
    return _client


def _generate(prompt: str, config: types.GenerateContentConfig):
    client = _get_client()  # outside the try so a missing key isn't reported as a network problem
    for attempt in range(len(RETRY_DELAYS) + 1):
        try:
            return client.models.generate_content(
                model=settings.gemini_model, contents=prompt, config=config
            )
        except errors.APIError as exc:
            retryable = exc.code in RETRY_CODES and attempt < len(RETRY_DELAYS)
            log.warning("Gemini error %s (attempt %d)", exc.code, attempt + 1)
            if retryable:
                time.sleep(RETRY_DELAYS[attempt])
                continue
            raise _friendly(exc)
        except Exception:
            log.exception("Unexpected error calling Gemini")
            raise AppError(502, "Could not reach the AI service. Please try again.")


def _friendly(exc: errors.APIError) -> AppError:
    if exc.code == 429:
        return AppError(429, "The AI service is busy right now (rate limit). Please retry in a minute.")
    if exc.code in (401, 403):
        return AppError(502, "The AI service rejected our credentials. Please contact the site owner.")
    if exc.code == 400:
        return AppError(502, "The AI service could not process this input. Try a shorter or different job description.")
    return AppError(502, "The AI service is having trouble. Please try again shortly.")


def customize(jd: str, resume_text: str, sections: list[str], style: str) -> LLMOutput:
    key = hashlib.sha256(
        "\x00".join([jd, resume_text, ",".join(sorted(sections)), style, settings.gemini_model]).encode()
    ).hexdigest()
    with _cache_lock:
        if key in _cache:
            _cache.move_to_end(key)
            return _cache[key]

    config = types.GenerateContentConfig(
        system_instruction=CUSTOMIZE_SYSTEM,
        response_mime_type="application/json",
        response_schema=LLMOutput,
        temperature=0.3,
    )
    prompt = build_customize_prompt(jd, resume_text, sections, style)

    # structured output occasionally comes back empty or cut off, so one more try
    result = None
    for _ in range(2):
        parsed = _generate(prompt, config).parsed
        if isinstance(parsed, LLMOutput):
            result = parsed
            break
    if result is None:
        raise AppError(502, "The AI returned an unreadable answer. Please try again.")

    with _cache_lock:
        _cache[key] = result
        if len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
    return result


def cover_letter(jd: str, resume_text: str, tone: str) -> str:
    config = types.GenerateContentConfig(
        system_instruction=COVER_LETTER_SYSTEM, temperature=0.7
    )
    text = (_generate(build_cover_letter_prompt(jd, resume_text, tone), config).text or "").strip()
    if not text:
        raise AppError(502, "The AI returned an empty cover letter. Please try again.")
    return text
