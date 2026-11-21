"""Private MinIO object storage — accessible only by the API on the Docker network."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path

from minio import Minio
from minio.commonconfig import ENABLED
from minio.error import S3Error
from minio.versioningconfig import VersioningConfig

from app.config import settings

logger = logging.getLogger(__name__)


@lru_cache
def get_client() -> Minio:
    return Minio(
        settings.minio_endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=settings.minio_secure,
    )


def ensure_bucket() -> None:
    client = get_client()
    bucket = settings.minio_bucket
    if not client.bucket_exists(bucket):
        client.make_bucket(bucket)
        logger.info("Created MinIO bucket %s", bucket)
    try:
        client.set_bucket_versioning(bucket, VersioningConfig(ENABLED))
    except S3Error:
        # Versioning optional; ignore if unsupported
        pass
    # Explicitly deny anonymous access (default is private; reinforce via empty policy)
    try:
        client.delete_bucket_policy(bucket)
    except S3Error:
        pass


def put_file(object_key: str, path: Path, content_type: str = "application/octet-stream") -> str:
    client = get_client()
    client.fput_object(
        settings.minio_bucket,
        object_key,
        str(path),
        content_type=content_type,
    )
    return object_key


def put_bytes(object_key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
    from io import BytesIO

    client = get_client()
    client.put_object(
        settings.minio_bucket,
        object_key,
        BytesIO(data),
        length=len(data),
        content_type=content_type,
    )
    return object_key


def download_file(object_key: str, dest: Path) -> Path:
    client = get_client()
    dest.parent.mkdir(parents=True, exist_ok=True)
    client.fget_object(settings.minio_bucket, object_key, str(dest))
    return dest


def delete_prefix(prefix: str) -> int:
    client = get_client()
    removed = 0
    objects = client.list_objects(settings.minio_bucket, prefix=prefix, recursive=True)
    to_delete = [obj.object_name for obj in objects if obj.object_name]
    for name in to_delete:
        try:
            client.remove_object(settings.minio_bucket, name)
            removed += 1
        except S3Error as exc:
            logger.warning("Failed to delete %s: %s", name, exc)
    return removed


def purge_expired_objects(ttl_seconds: int | None = None) -> int:
    ttl = ttl_seconds if ttl_seconds is not None else settings.temp_ttl_seconds
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=ttl)
    client = get_client()
    removed = 0
    objects = client.list_objects(settings.minio_bucket, prefix="jobs/", recursive=True)
    for obj in objects:
        if not obj.object_name or not obj.last_modified:
            continue
        last = obj.last_modified
        if last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        if last < cutoff:
            try:
                client.remove_object(settings.minio_bucket, obj.object_name)
                removed += 1
            except S3Error as exc:
                logger.warning("Failed to purge %s: %s", obj.object_name, exc)
    return removed


def ping() -> bool:
    try:
        get_client().bucket_exists(settings.minio_bucket)
        return True
    except Exception:
        logger.exception("MinIO ping failed")
        return False
