"""Private MinIO object storage — accessible only by the API on the Docker network."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path

from minio import Minio
from minio.deleteobjects import DeleteObject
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
    # S3 API uses Suspended (not Disabled) to stop creating new versions
    try:
        client.set_bucket_versioning(bucket, VersioningConfig("Suspended"))
        logger.info("MinIO versioning suspended for bucket %s", bucket)
    except S3Error as exc:
        logger.warning("Could not suspend MinIO versioning: %s", exc)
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
    """Delete all objects (and all versions) under a prefix."""
    client = get_client()
    bucket = settings.minio_bucket

    to_delete: list[DeleteObject] = []
    try:
        versions = client.list_objects(
            bucket, prefix=prefix, recursive=True, include_version=True
        )
        for obj in versions:
            if obj.object_name:
                to_delete.append(DeleteObject(obj.object_name, obj.version_id))
    except S3Error as exc:
        logger.warning("Versioned list failed (%s); falling back", exc)

    if not to_delete:
        for obj in client.list_objects(bucket, prefix=prefix, recursive=True):
            if obj.object_name:
                to_delete.append(DeleteObject(obj.object_name))

    if not to_delete:
        return 0

    errors = list(client.remove_objects(bucket, to_delete))
    for err in errors:
        logger.warning("Failed to delete MinIO object: %s", err)
    return max(0, len(to_delete) - len(errors))


def purge_expired_objects(ttl_seconds: int | None = None) -> int:
    ttl = ttl_seconds if ttl_seconds is not None else settings.temp_ttl_seconds
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=ttl)
    client = get_client()
    bucket = settings.minio_bucket
    removed = 0

    try:
        objects = client.list_objects(
            bucket, prefix="jobs/", recursive=True, include_version=True
        )
    except S3Error:
        objects = client.list_objects(bucket, prefix="jobs/", recursive=True)

    to_delete: list[DeleteObject] = []
    for obj in objects:
        if not obj.object_name:
            continue
        last = obj.last_modified
        if not last:
            continue
        if last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        if last < cutoff:
            to_delete.append(DeleteObject(obj.object_name, getattr(obj, "version_id", None)))

    if not to_delete:
        return 0

    errors = list(client.remove_objects(bucket, to_delete))
    for err in errors:
        logger.warning("Failed to purge MinIO object: %s", err)
    removed = max(0, len(to_delete) - len(errors))
    return removed


def ping() -> bool:
    try:
        get_client().bucket_exists(settings.minio_bucket)
        return True
    except Exception:
        logger.exception("MinIO ping failed")
        return False
