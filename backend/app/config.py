from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    allowed_origins: str = "http://localhost:3000"
    max_file_mb: int = 5
    rate_limit_per_min: int = 8

    @property
    def max_file_bytes(self) -> int:
        return self.max_file_mb * 1024 * 1024

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


settings = Settings()

# input limits
MIN_JD_CHARS = 100
MAX_JD_CHARS = 10_000
MIN_RESUME_CHARS = 200
MAX_RESUME_CHARS = 20_000
MAX_PDF_PAGES = 6
