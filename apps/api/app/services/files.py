from pathlib import Path

from fastapi import HTTPException

ALLOWED_PDF = {".pdf"}
ALLOWED_DOC = {".doc", ".docx", ".odt"}
ALLOWED_SHEET = {".xls", ".xlsx", ".ods", ".csv"}

_CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".odt": "application/vnd.oasis.opendocument.text",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".ods": "application/vnd.oasis.opendocument.spreadsheet",
    ".csv": "text/csv",
}

# OLE Compound Document (legacy .doc / .xls)
_OLE_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
# ZIP container (docx/xlsx/odt/ods)
_ZIP_MAGIC = b"PK\x03\x04"
_PDF_MAGIC = b"%PDF"


def guess_content_type(name: str) -> str:
    return _CONTENT_TYPES.get(Path(name).suffix.lower(), "application/octet-stream")


def validate_magic(path: Path, ext: str) -> None:
    """Reject files whose content does not match the declared extension."""
    head = path.read_bytes()[:8]
    if len(head) < 4:
        raise HTTPException(status_code=400, detail="File content is empty or truncated")

    ext = ext.lower()
    if ext == ".pdf":
        if not head.startswith(_PDF_MAGIC):
            raise HTTPException(status_code=400, detail="File is not a valid PDF")
        return

    if ext in {".docx", ".xlsx", ".odt", ".ods"}:
        if not head.startswith(_ZIP_MAGIC):
            raise HTTPException(
                status_code=400,
                detail=f"File is not a valid Office Open XML / ODF document ({ext})",
            )
        return

    if ext in {".doc", ".xls"}:
        if not head.startswith(_OLE_MAGIC):
            raise HTTPException(
                status_code=400,
                detail=f"File is not a valid legacy Office document ({ext})",
            )
        return

    if ext == ".csv":
        # Allow any text-ish CSV; reject obvious PDF/OLE polyglots
        if head.startswith(_PDF_MAGIC) or head.startswith(_OLE_MAGIC):
            raise HTTPException(status_code=400, detail="File is not a CSV")
        return
