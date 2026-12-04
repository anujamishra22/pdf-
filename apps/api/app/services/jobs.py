"""Job workspace: local scratch for CLI tools + private MinIO for object storage."""

from __future__ import annotations

import hashlib
import logging
import secrets
import shutil
from pathlib import Path

import aiofiles
from fastapi import HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.config import settings
from app.services import storage
from app.services.files import guess_content_type, validate_magic

logger = logging.getLogger(__name__)

_CHUNK_SIZE = 1024 * 1024  # 1 MiB


class Job:
    def __init__(self) -> None:
        self.id = secrets.token_urlsafe(24)
        self.dir = settings.temp_dir / self.id
        self.dir.mkdir(parents=True, exist_ok=True)
        try:
            self.dir.chmod(0o700)
        except OSError:
            pass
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

        # Stream to disk with a hard size cap (avoid buffering entire upload in RAM)
        tmp_name = f"upload-{secrets.token_hex(8)}{ext}"
        path = self.dir / tmp_name
        written = 0
        digest = hashlib.sha256()
        try:
            async with aiofiles.open(path, "wb") as out:
                while True:
                    chunk = await upload.read(_CHUNK_SIZE)
                    if not chunk:
                        break
                    written += len(chunk)
                    if written > settings.max_upload_bytes:
                        raise HTTPException(
                            status_code=413,
                            detail=f"File exceeds {settings.max_upload_mb}MB limit",
                        )
                    digest.update(chunk)
                    await out.write(chunk)
        except Exception:
            path.unlink(missing_ok=True)
            raise

        if written == 0:
            path.unlink(missing_ok=True)
            raise HTTPException(status_code=400, detail="Empty file")

        validate_magic(path, ext)

        safe_name = filename or f"{digest.hexdigest()[:16]}{ext}"
        final = self.dir / safe_name
        if final != path:
            path.replace(final)
            path = final

        if settings.minio_enabled:
            key = self.object_key(safe_name)
            storage.put_file(key, path, content_type=guess_content_type(safe_name))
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
