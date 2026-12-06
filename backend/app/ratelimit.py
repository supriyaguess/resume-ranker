import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.config import settings
from app.errors import AppError

WINDOW_SECONDS = 60
MAX_TRACKED_IPS = 5000

_hits: dict[str, deque[float]] = defaultdict(deque)
_lock = threading.Lock()  # routes run in a threadpool


def _client_ip(request: Request) -> str:
    # The platform proxy (Render) appends the address it actually saw to the END of
    # X-Forwarded-For. Anything before that was sent by the client and can be faked.
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.client.host if request.client else "unknown"


def _evict(now: float) -> None:
    for key in [k for k, q in _hits.items() if not q or now - q[-1] > WINDOW_SECONDS]:
        del _hits[key]
    if len(_hits) >= MAX_TRACKED_IPS:  # still full of active entries: drop the oldest half
        for key in list(_hits)[: len(_hits) // 2]:
            del _hits[key]


def rate_limit(request: Request) -> None:
    """Per-IP sliding window. Protects the free Gemini quota on the public URL."""
    ip = _client_ip(request)
    with _lock:
        now = time.monotonic()
        if ip not in _hits and len(_hits) >= MAX_TRACKED_IPS:
            _evict(now)

        window = _hits[ip]
        while window and now - window[0] > WINDOW_SECONDS:
            window.popleft()

        if len(window) >= settings.rate_limit_per_min:
            wait = int(WINDOW_SECONDS - (now - window[0])) + 1
            raise AppError(429, f"Too many requests. Please try again in {wait} seconds.")
        window.append(now)


def reset() -> None:
    with _lock:
        _hits.clear()
