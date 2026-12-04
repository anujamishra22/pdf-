import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

from app.cleanup import cleanup_loop
from app.config import settings
from app.limiter import limiter
from app.routers import compress, convert, repair, security

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class OptionalApiKeyMiddleware(BaseHTTPMiddleware):
    """If API_KEY is set, require matching X-API-Key on /api/* (except health)."""

    async def dispatch(self, request: Request, call_next):
        key = (settings.api_key or "").strip()
        path = request.url.path
        if key and path.startswith("/api/") and path != "/api/health":
            provided = request.headers.get("X-API-Key", "")
            if provided != key:
                return JSONResponse(status_code=401, content={"detail": "Invalid or missing API key"})
        return await call_next(request)


async def _wait_for_minio(retries: int = 30, delay: float = 2.0) -> None:
    from app.services import storage

    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            storage.ensure_bucket()
            logger.info(
                "MinIO ready endpoint=%s bucket=%s (attempt %s)",
                settings.minio_endpoint,
                settings.minio_bucket,
                attempt,
            )
            return
        except Exception as exc:
            last_err = exc
            logger.warning("MinIO not ready yet (%s/%s): %s", attempt, retries, exc)
            await asyncio.sleep(delay)
    raise RuntimeError(f"MinIO unavailable after {retries} attempts: {last_err}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.minio_enabled:
        try:
            await _wait_for_minio()
        except Exception:
            logger.exception("MinIO init failed — server tools may not persist objects")
    task = asyncio.create_task(cleanup_loop())
    logger.info("PDF Master API started; scratch dir=%s", settings.temp_dir)
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="PDF Master API",
    version="1.0.0",
    lifespan=lifespan,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(OptionalApiKeyMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Type"],
)

app.include_router(compress.router, prefix="/api")
app.include_router(repair.router, prefix="/api")
app.include_router(security.router, prefix="/api")
app.include_router(convert.router, prefix="/api")


@app.get("/api/health")
@limiter.limit("60/minute")
async def health(request: Request):
    minio_ok = None
    if settings.minio_enabled:
        from app.services import storage

        minio_ok = storage.ping()
    return {
        "status": "ok" if (minio_ok is not False) else "degraded",
        "service": "pdf-master-api",
        "storage": {
            "minio_enabled": settings.minio_enabled,
            "minio_ok": minio_ok,
            "public_access": False,
        },
    }


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})
