from fastapi import APIRouter, BackgroundTasks, File, UploadFile

from app.services.files import ALLOWED_DOC, ALLOWED_PDF
from app.services.jobs import create_job
from app.services.libreoffice import convert
from app.services.office_export import pdf_to_docx, pdf_to_xlsx

router = APIRouter(prefix="/convert", tags=["convert"])


@router.post("/word-to-pdf")
async def word_to_pdf(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_DOC)
        out = await convert(src, job.dir, "pdf")
        return job.file_response(
            out,
            media_type="application/pdf",
            filename=f"{src.stem}.pdf",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise


@router.post("/pdf-to-word")
async def pdf_to_word(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_PDF, filename="input.pdf")
        out = await pdf_to_docx(src, job.dir)
        return job.file_response(
            out,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            filename=f"{src.stem}.docx",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise


@router.post("/pdf-to-excel")
async def pdf_to_excel(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    job = create_job()
    try:
        src = await job.save_upload(file, allowed_ext=ALLOWED_PDF, filename="input.pdf")
        out = await pdf_to_xlsx(src, job.dir)
        return job.file_response(
            out,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=f"{src.stem}.xlsx",
            background_tasks=background_tasks,
        )
    except Exception:
        job.cleanup()
        raise
