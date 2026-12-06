import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.errors import AppError
from app.routes import cover_letter, customize, download

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(title="Resume Tailor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.middleware("http")
async def reject_huge_uploads(request: Request, call_next):
    # stop obviously oversized bodies before they are read into memory
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > settings.max_file_bytes + 100_000:
        return JSONResponse(
            {"detail": f"File is too large. Maximum size is {settings.max_file_mb} MB."},
            status_code=413,
        )
    return await call_next(request)


@app.exception_handler(AppError)
async def handle_app_error(_: Request, exc: AppError):
    return JSONResponse({"detail": exc.message}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    field = first["loc"][-1]
    return JSONResponse({"detail": f"Invalid or missing field: {field}"}, status_code=422)


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(customize.router)
app.include_router(cover_letter.router)
app.include_router(download.router)
