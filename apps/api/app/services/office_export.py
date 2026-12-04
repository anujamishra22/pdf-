"""PDF → Office converters (more reliable than LibreOffice for these directions)."""

from __future__ import annotations

import asyncio
import logging
import re
from pathlib import Path

from fastapi import HTTPException

logger = logging.getLogger(__name__)

_EXPORT_TIMEOUT = 180.0


def _pdf_to_docx_sync(input_path: Path, output_path: Path) -> Path:
    try:
        from pdf2docx import Converter
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="PDF to Word converter is not installed on the server",
        ) from exc

    try:
        converter = Converter(str(input_path))
        try:
            converter.convert(str(output_path))
        finally:
            converter.close()
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("PDF to Word failed: %s", exc)
        raise HTTPException(status_code=500, detail="PDF to Word failed") from exc

    if not output_path.exists() or output_path.stat().st_size == 0:
        raise HTTPException(status_code=500, detail="PDF to Word produced no output file")
    return output_path


def _split_row(line: str) -> list[str]:
    if "\t" in line:
        return [c.strip() for c in line.split("\t")]
    parts = re.split(r"\s{2,}", line.strip())
    return [p for p in parts if p]


def _pdf_to_xlsx_sync(input_path: Path, output_path: Path) -> Path:
    try:
        from openpyxl import Workbook
        from pypdf import PdfReader
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="PDF to Excel converter is not installed on the server",
        ) from exc

    try:
        reader = PdfReader(str(input_path))
        workbook = Workbook()
        default = workbook.active
        workbook.remove(default)

        for index, page in enumerate(reader.pages, start=1):
            sheet = workbook.create_sheet(title=f"Page {index}"[:31])
            text = page.extract_text() or ""
            rows = [line for line in text.splitlines() if line.strip()]
            if not rows:
                sheet.append([f"(no extractable text on page {index})"])
                continue
            for line in rows:
                sheet.append(_split_row(line))

        if not workbook.sheetnames:
            sheet = workbook.create_sheet(title="Sheet1")
            sheet.append(["(empty PDF)"])

        workbook.save(str(output_path))
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("PDF to Excel failed: %s", exc)
        raise HTTPException(status_code=500, detail="PDF to Excel failed") from exc

    if not output_path.exists() or output_path.stat().st_size == 0:
        raise HTTPException(status_code=500, detail="PDF to Excel produced no output file")
    return output_path


async def pdf_to_docx(input_path: Path, output_dir: Path) -> Path:
    output_path = output_dir / f"{input_path.stem}.docx"
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_pdf_to_docx_sync, input_path, output_path),
            timeout=_EXPORT_TIMEOUT,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(status_code=504, detail="PDF to Word timed out") from exc


async def pdf_to_xlsx(input_path: Path, output_dir: Path) -> Path:
    output_path = output_dir / f"{input_path.stem}.xlsx"
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_pdf_to_xlsx_sync, input_path, output_path),
            timeout=_EXPORT_TIMEOUT,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(status_code=504, detail="PDF to Excel timed out") from exc
