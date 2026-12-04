FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    ghostscript \
    qpdf \
    libreoffice-writer \
    libreoffice-calc \
    fonts-dejavu \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 pdfmaster \
    && useradd --system --uid 10001 --gid pdfmaster --home-dir /app --shell /usr/sbin/nologin pdfmaster

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN mkdir -p /app/tmp \
    && chown -R pdfmaster:pdfmaster /app \
    && chmod 700 /app/tmp

USER pdfmaster

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -f http://127.0.0.1:8000/api/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--timeout-keep-alive", "120"]
