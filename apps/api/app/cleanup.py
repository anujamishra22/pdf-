import asyncio
import logging
import time

from app.config import settings

logger = logging.getLogger(__name__)


def purge_local_expired(ttl_seconds: int | None = None) -> int:
    ttl = ttl_seconds if ttl_seconds is not None else settings.temp_ttl_seconds
    now = time.time()
    removed = 0
    root = settings.temp_dir
    if not root.exists():
        return 0
    for path in root.iterdir():
        try:
            if path.is_file() and now - path.stat().st_mtime > ttl:
                path.unlink(missing_ok=True)
                removed += 1
            elif path.is_dir() and now - path.stat().st_mtime > ttl:
                for child in path.rglob("*"):
                    if child.is_file():
                        child.unlink(missing_ok=True)
                path.rmdir()
                removed += 1
        except OSError as exc:
            logger.warning("Failed to purge %s: %s", path, exc)
    return removed


def purge_expired(ttl_seconds: int | None = None) -> int:
    removed = purge_local_expired(ttl_seconds)
    if settings.minio_enabled:
        try:
            from app.services import storage

            removed += storage.purge_expired_objects(ttl_seconds)
        except Exception:
            logger.exception("MinIO purge failed")
    return removed


async def cleanup_loop(interval_seconds: int = 60) -> None:
    while True:
        try:
            removed = purge_expired()
            if removed:
                logger.info("Purged %s expired temp objects/files", removed)
        except Exception:
            logger.exception("Cleanup loop error")
        await asyncio.sleep(interval_seconds)
