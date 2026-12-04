"""qpdf wrappers — passwords never appear on process argv."""

from __future__ import annotations

import logging
import os
import stat
import tempfile
from pathlib import Path

from fastapi import HTTPException

from app.services.cli import ToolMissingError, require_binary, run_cmd

logger = logging.getLogger(__name__)


def _secure_unlink(path: Path) -> None:
    try:
        if path.exists():
            # Best-effort wipe of small secret files
            size = path.stat().st_size
            with path.open("wb") as fh:
                fh.write(b"\0" * size)
            path.unlink(missing_ok=True)
    except OSError:
        logger.warning("Failed to wipe secret file %s", path)


def _write_secret_file(contents: str) -> Path:
    fd, name = tempfile.mkstemp(prefix="qpdf-secret-", suffix=".txt")
    path = Path(name)
    try:
        os.write(fd, contents.encode("utf-8"))
    finally:
        os.close(fd)
    os.chmod(path, stat.S_IRUSR | stat.S_IWUSR)  # 0o600
    return path


async def protect_pdf(
    input_path: Path,
    output_path: Path,
    user_password: str,
    owner_password: str | None = None,
) -> Path:
    try:
        qpdf = require_binary("qpdf")
    except ToolMissingError as exc:
        raise HTTPException(status_code=503, detail="PDF encryption tool unavailable") from exc

    owner = owner_password or user_password
    # @argsfile keeps passwords off argv /proc/cmdline
    args_file = _write_secret_file(
        "\n".join(
            [
                "--encrypt",
                user_password,
                owner,
                "256",
                "--",
                str(input_path),
                str(output_path),
                "",
            ]
        )
    )
    try:
        code, _, stderr = await run_cmd([qpdf, f"@{args_file}"], timeout=120)
    finally:
        _secure_unlink(args_file)

    if code != 0 or not output_path.exists():
        logger.error("qpdf protect failed: %s", stderr[:500] if stderr else "unknown")
        raise HTTPException(status_code=500, detail="Protect failed")
    return output_path


async def unlock_pdf(input_path: Path, output_path: Path, password: str) -> Path:
    try:
        qpdf = require_binary("qpdf")
    except ToolMissingError as exc:
        raise HTTPException(status_code=503, detail="PDF unlock tool unavailable") from exc

    pwd_file = _write_secret_file(password + "\n")
    try:
        code, _, stderr = await run_cmd(
            [
                qpdf,
                f"--password-file={pwd_file}",
                "--decrypt",
                str(input_path),
                str(output_path),
            ],
            timeout=120,
        )
    finally:
        _secure_unlink(pwd_file)

    if code != 0 or not output_path.exists():
        detail = stderr or "Unlock failed"
        if "invalid password" in detail.lower() or "incorrect password" in detail.lower():
            raise HTTPException(status_code=401, detail="Incorrect password")
        logger.error("qpdf unlock failed: %s", detail[:500])
        raise HTTPException(status_code=500, detail="Unlock failed")
    return output_path
