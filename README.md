# PDF Master

Hybrid PDF toolkit: browser tools (`pdf-lib` / PDF.js) + FastAPI server tools (Ghostscript, qpdf, LibreOffice, pyHanko) + private MinIO storage.

## Structure

```
apps/web      Next.js UI
apps/api      FastAPI workers
Caddyfile    Public gateway (UI + /api)
docker-compose.yml   Coolify / production stack
```

## Deploy on Coolify

See **[COOLIFY.md](./COOLIFY.md)** for the full guide.

Short version: Docker Compose resource → set MinIO secrets + `CORS_ORIGINS` → attach domain to **`gateway`** only.

## Local development

### UI

```bash
cd apps/web
npm install
npm run dev
```

### API + MinIO (Docker)

```bash
cp .env.example .env   # set strong MinIO passwords
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

- App via gateway: [http://localhost:3080](http://localhost:3080)
- Direct API: compose exposes API only inside the network; use the gateway or run API locally

For UI-only local work against a local API:

```bash
# apps/web/.env.local
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Tool routing

| Browser | Server |
|---------|--------|
| Merge, split, rotate, extract, delete, rearrange | Compress, repair |
| Page numbers, watermark, text/images, forms | Protect / unlock |
| JPG ↔ PDF, compare text | Word → PDF, PDF → Word / Excel |

Server jobs store objects in a **private MinIO bucket** (no public URL); the API streams results to the browser.
