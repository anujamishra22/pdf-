from fastapi import APIRouter, BackgroundTasks, File, Request, UploadFile

from app.limiter import limiter
from app.services.files import ALLOWED_PDF
from app.services.ghostscript import repair_pdf
from app.services.jobs import create_job

router = APIRouter(prefix="/repair", tags=["repair"])


@router.post("")
@limiter.limit("10/minute")
async def repair(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_PDF, filename="input.pdf")
        out = job.dir / "repaired.pdf"
        await repair_pdf(src, out)
        return job.file_response(
            out,
            media_type="application/pdf",
            filename="repaired.pdf",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise
