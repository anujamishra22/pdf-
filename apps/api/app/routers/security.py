from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, UploadFile

from app.limiter import limiter
from app.services.files import ALLOWED_PDF
from app.services.jobs import create_job
from app.services.qpdf import protect_pdf, unlock_pdf

router = APIRouter(tags=["security"])


@router.post("/protect")
@limiter.limit("15/minute")
async def protect(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: str = Form(...),
    owner_password: str | None = Form(None),
):
    if not password:
        raise HTTPException(status_code=400, detail="Password is required")
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_PDF, filename="input.pdf")
        out = job.dir / "protected.pdf"
        await protect_pdf(src, out, user_password=password, owner_password=owner_password)
        return job.file_response(
            out,
            media_type="application/pdf",
            filename="protected.pdf",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise


@router.post("/unlock")
@limiter.limit("5/minute")
async def unlock(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: str = Form(...),
):
    if not password:
        raise HTTPException(status_code=400, detail="Password is required")
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_PDF, filename="input.pdf")
        out = job.dir / "unlocked.pdf"
        await unlock_pdf(src, out, password=password)
        return job.file_response(
            out,
            media_type="application/pdf",
            filename="unlocked.pdf",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise
