from fastapi import APIRouter, BackgroundTasks, File, Form, UploadFile

from app.services.files import ALLOWED_PDF
from app.services.ghostscript import compress_pdf
from app.services.jobs import create_job

router = APIRouter(prefix="/compress", tags=["compress"])


@router.post("")
async def compress(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    quality: str = Form("ebook"),
):
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_PDF, filename="input.pdf")
        out = job.dir / "compressed.pdf"
        await compress_pdf(src, out, quality=quality)
        return job.file_response(
            out,
            media_type="application/pdf",
            filename="compressed.pdf",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise
