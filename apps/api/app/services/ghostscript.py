from pathlib import Path

from fastapi import HTTPException

from app.services.cli import ToolMissingError, require_binary, run_cmd


QUALITY_PRESETS = {
    "screen": "/screen",
    "ebook": "/ebook",
    "printer": "/printer",
    "prepress": "/prepress",
}


async def compress_pdf(input_path: Path, output_path: Path, quality: str = "ebook") -> Path:
    try:
        gs = require_binary("gs")
    except ToolMissingError:
        # Windows Ghostscript binary name
        try:
            gs = require_binary("gswin64c")
        except ToolMissingError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    preset = QUALITY_PRESETS.get(quality, QUALITY_PRESETS["ebook"])
    code, _, stderr = await run_cmd(
        [
            gs,
            "-sDEVICE=pdfwrite",
            "-dCompatibilityLevel=1.4",
            f"-dPDFSETTINGS={preset}",
            "-dNOPAUSE",
            "-dQUIET",
            "-dBATCH",
            f"-sOutputFile={output_path}",
            str(input_path),
        ],
        timeout=180,
    )
    if code != 0 or not output_path.exists():
        raise HTTPException(status_code=500, detail=f"Compression failed: {stderr or 'unknown error'}")
    return output_path


async def repair_pdf(input_path: Path, output_path: Path) -> Path:
    try:
        gs = require_binary("gs")
    except ToolMissingError:
        try:
            gs = require_binary("gswin64c")
        except ToolMissingError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    code, _, stderr = await run_cmd(
        [
            gs,
            "-o",
            str(output_path),
            "-sDEVICE=pdfwrite",
            "-dPDFSETTINGS=/prepress",
            str(input_path),
        ],
        timeout=180,
    )
    if code != 0 or not output_path.exists():
        # Fallback to qpdf --repair if available
        try:
            qpdf = require_binary("qpdf")
        except ToolMissingError:
            raise HTTPException(status_code=500, detail=f"Repair failed: {stderr or 'unknown error'}")
        code2, _, stderr2 = await run_cmd(
            [qpdf, "--repair", str(input_path), str(output_path)],
            timeout=120,
        )
        if code2 != 0 or not output_path.exists():
            raise HTTPException(
                status_code=500,
                detail=f"Repair failed: {stderr2 or stderr or 'unknown error'}",
            )
    return output_path
