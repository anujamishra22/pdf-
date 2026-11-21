from pathlib import Path
import secrets

from fastapi import HTTPException

from app.services.cli import ToolMissingError, require_binary, run_cmd


def _find_soffice() -> str:
    for name in ("soffice", "libreoffice"):
        try:
            return require_binary(name)
        except ToolMissingError:
            continue
    raise ToolMissingError("LibreOffice (soffice) is not installed on the server")


async def convert(input_path: Path, output_dir: Path, target_ext: str) -> Path:
    """LibreOffice conversion — used for Word/ODT → PDF."""
    try:
        soffice = _find_soffice()
    except ToolMissingError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    filter_map = {
        "pdf": "pdf:writer_pdf_Export",
        "docx": "docx",
        "xlsx": "xlsx",
    }
    if target_ext not in filter_map:
        raise HTTPException(status_code=400, detail=f"Unsupported target: {target_ext}")

    profile = output_dir / f"lo-profile-{secrets.token_hex(6)}"
    profile.mkdir(parents=True, exist_ok=True)
    # file URI LibreOffice expects on Linux containers
    user_install = f"file://{profile.resolve().as_posix()}"

    convert_to = filter_map[target_ext]
    code, stdout, stderr = await run_cmd(
        [
            soffice,
            "--headless",
            "--norestore",
            "--nolockcheck",
            "--nodefault",
            "--nofirststartwizard",
            f"-env:UserInstallation={user_install}",
            "--convert-to",
            convert_to,
            "--outdir",
            str(output_dir),
            str(input_path),
        ],
        timeout=180,
        cwd=output_dir,
    )
    if code != 0:
        raise HTTPException(
            status_code=500,
            detail=f"Conversion failed: {stderr or stdout or 'unknown error'}",
        )

    expected = output_dir / f"{input_path.stem}.{target_ext}"
    if expected.exists() and expected.stat().st_size > 0:
        return expected

    matches = [
        m
        for m in output_dir.glob("*")
        if m.is_file() and m.suffix.lower() == f".{target_ext}" and m != input_path
    ]
    if matches:
        return max(matches, key=lambda p: p.stat().st_mtime)

    raise HTTPException(
        status_code=500,
        detail=f"Conversion produced no output file ({stderr or stdout or 'no details'})",
    )
