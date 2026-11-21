"""Job workspace: local scratch for CLI tools + private MinIO for object storage."""

from __future__ import annotations

import hashlib
import logging
import secrets
import shutil
from pathlib import Path

from fastapi import HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.config import settings
from app.services import storage
from app.services.files import guess_content_type

logger = logging.getLogger(__name__)


class Job:
    def __init__(self) -> None:
        self.id = secrets.token_urlsafe(24)
        self.dir = settings.temp_dir / self.id
        self.dir.mkdir(parents=True, exist_ok=True)
        self.prefix = f"jobs/{self.id}/"
        self._object_keys: list[str] = []

    def object_key(self, name: str) -> str:
        return f"{self.prefix}{name}"

    async def save_upload(
        self,
        upload: UploadFile,
        *,
        allowed_ext: set[str],
        filename: str | None = None,
    ) -> Path:
        if not upload.filename:
            raise HTTPException(status_code=400, detail="Missing filename")
        ext = Path(upload.filename).suffix.lower()
        if ext not in allowed_ext:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '{ext}'. Allowed: {sorted(allowed_ext)}",
            )

        data = await upload.read()
        if len(data) > settings.max_upload_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds {settings.max_upload_mb}MB limit",
            )
        if len(data) == 0:
            raise HTTPException(status_code=400, detail="Empty file")

        safe_name = filename or f"{hashlib.sha256(data[:4096]).hexdigest()[:16]}{ext}"
        path = self.dir / safe_name
        path.write_bytes(data)

        if settings.minio_enabled:
            key = self.object_key(safe_name)
            storage.put_bytes(key, data, content_type=guess_content_type(safe_name))
            self._object_keys.append(key)

        return path

    def store_result(self, path: Path, name: str | None = None) -> Path:
        """Upload a processed file into the private job prefix."""
        object_name = name or path.name
        if settings.minio_enabled and path.exists():
            key = self.object_key(object_name)
            storage.put_file(key, path, content_type=guess_content_type(object_name))
            self._object_keys.append(key)
        return path

    def cleanup(self) -> None:
        if settings.minio_enabled:
            try:
                removed = storage.delete_prefix(self.prefix)
                if removed:
                    logger.info("Deleted %s MinIO objects for job %s", removed, self.id)
            except Exception:
                logger.exception("MinIO cleanup failed for job %s", self.id)
        shutil.rmtree(self.dir, ignore_errors=True)

    def file_response(
        self,
        path: Path,
        *,
        media_type: str,
        filename: str,
        background_tasks,
    ) -> FileResponse:
        self.store_result(path, filename)
        background_tasks.add_task(self.cleanup)
        return FileResponse(path, media_type=media_type, filename=filename)


def create_job() -> Job:
    return Job()
