from pathlib import Path
from typing import Annotated, Any

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    max_upload_mb: int = 200
    temp_ttl_seconds: int = 15 * 60
    temp_dir: Path = Path(__file__).resolve().parent.parent / "tmp"
    # NoDecode: allow comma-separated env values (Coolify-friendly), not only JSON
    cors_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    rate_limit: str = "30/minute"
    unlock_rate_limit: str = "5/minute"
    # Optional shared secret for public lockdown; empty = anonymous (rate-limited) access
    api_key: str | None = None

    minio_endpoint: str = "minio:9000"
    minio_access_key: str = ""
    minio_secret_key: str = ""
    minio_bucket: str = "pdf-master-jobs"
    minio_secure: bool = False
    minio_enabled: bool = True

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> list[str]:
        if value is None or value == "":
            return [
                "http://localhost:3000",
                "http://127.0.0.1:3000",
            ]
        if isinstance(value, list):
            return [str(v).strip() for v in value if str(v).strip()]
        if isinstance(value, str):
            text = value.strip()
            if text.startswith("["):
                import json

                parsed = json.loads(text)
                return [str(v).strip() for v in parsed if str(v).strip()]
            return [part.strip() for part in text.split(",") if part.strip()]
        return value

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


settings = Settings()
settings.temp_dir.mkdir(parents=True, exist_ok=True)
