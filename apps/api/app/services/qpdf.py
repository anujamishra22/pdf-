from pathlib import Path

from fastapi import HTTPException

from app.services.cli import ToolMissingError, require_binary, run_cmd


async def protect_pdf(
    input_path: Path,
    output_path: Path,
    user_password: str,
    owner_password: str | None = None,
) -> Path:
    try:
        qpdf = require_binary("qpdf")
    except ToolMissingError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    owner = owner_password or user_password
    code, _, stderr = await run_cmd(
        [
            qpdf,
            "--encrypt",
            user_password,
            owner,
            "256",
            "--",
            str(input_path),
            str(output_path),
        ],
        timeout=120,
    )
    if code != 0 or not output_path.exists():
        raise HTTPException(status_code=500, detail=f"Protect failed: {stderr or 'unknown error'}")
    return output_path


async def unlock_pdf(input_path: Path, output_path: Path, password: str) -> Path:
    try:
        qpdf = require_binary("qpdf")
    except ToolMissingError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    code, _, stderr = await run_cmd(
        [
            qpdf,
            f"--password={password}",
            "--decrypt",
            str(input_path),
            str(output_path),
        ],
        timeout=120,
    )
    if code != 0 or not output_path.exists():
        detail = stderr or "Unlock failed"
        if "invalid password" in detail.lower() or "incorrect password" in detail.lower():
            raise HTTPException(status_code=401, detail="Incorrect password")
        raise HTTPException(status_code=500, detail=f"Unlock failed: {detail}")
    return output_path
