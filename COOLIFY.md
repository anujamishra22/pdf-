# Deploy PDF Master on Coolify

This stack is a **Docker Compose** app with one public entrypoint (`gateway`).

| Service   | Public? | Role |
|-----------|---------|------|
| `gateway` | Yes     | Caddy reverse proxy (UI + `/api`) |
| `web`     | No      | Next.js UI |
| `api`     | No      | FastAPI + Ghostscript / qpdf / LibreOffice |
| `minio`   | No      | Private object storage (API-only) |

## 1. Push the repo

Push this project to GitHub/GitLab/etc. Coolify will clone it.

## 2. Create a Coolify resource

1. **New Resource → Docker Compose**
2. Select this repository
3. Compose file: `docker-compose.yml` (default)
4. Base directory: `/` (repo root)

## 3. Environment variables

In Coolify → Environment Variables, set at least:

```env
MINIO_ROOT_USER=pdfmaster
MINIO_ROOT_PASSWORD=<long-random-secret>
MINIO_ACCESS_KEY=pdfmaster
MINIO_SECRET_KEY=<long-random-secret>
MINIO_BUCKET=pdf-master-jobs
CORS_ORIGINS=https://your-domain.example.com
NEXT_PUBLIC_API_URL=
MAX_UPLOAD_MB=200
RATE_LIMIT=30/minute
UNLOCK_RATE_LIMIT=5/minute
API_KEY=
```

Notes:

- `NEXT_PUBLIC_API_URL` should stay **empty** so the browser calls `/api/...` on the same domain (Caddy proxies to the API).
- After you know the final HTTPS domain, set `CORS_ORIGINS` to that exact origin (and rebuild/restart if needed).
- Leave `API_KEY` empty for anonymous browser tools. If set, clients must send `X-API-Key` (not suitable for a public iLovePDF-style UI unless you add a BFF).
- App-level rate limits are enforced via SlowAPI; `/api/unlock` is capped harder (`UNLOCK_RATE_LIMIT`).

## 4. Domain / SSL

1. Open the **`gateway`** service in Coolify
2. Set Domains to your URL **with container port 80**, e.g. `https://pdf.yourdomain.com:80`  
   (Coolify uses `:80` to pick the upstream port; visitors still use normal HTTPS without typing `:80`)
3. Coolify issues Let’s Encrypt certs
4. Do **not** assign domains to `web`, `api`, or `minio` — keep them private on the compose network

## 5. Persistent storage

Coolify will persist named volumes:

- `api_tmp` — scratch space for CLI tools
- `minio_data` — private object store

Keep both.

## 6. Deploy

Click **Deploy**. First build pulls LibreOffice/Ghostscript layers and may take several minutes.

Health checks:

- Gateway: `https://your-domain/`
- API (internal): `http://api:8000/api/health` (visible via Coolify logs / exec)

## 7. Local smoke test (optional)

```bash
cp .env.example .env
# edit secrets in .env
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

App: [http://localhost:3080](http://localhost:3080)

## Security checklist

- [ ] Strong MinIO passwords (16+ chars)
- [ ] MinIO not mapped to a public Coolify domain
- [ ] `CORS_ORIGINS` limited to your real HTTPS origin
- [ ] HTTPS enabled on the gateway domain
- [ ] `.env` not committed (already gitignored)
- [ ] Deploy `docker-compose.yml` only (not `docker-compose.local.yml`)
- [ ] Confirm API logs show rate-limit 429s under abuse tests
- [ ] Confirm jobs disappear from MinIO after download (versioning disabled)

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| API calls fail in browser | Confirm gateway domain is used; `NEXT_PUBLIC_API_URL` empty; Caddy routes `/api*` |
| `gswin64c` / tool missing | You are not on the Docker API image — redeploy compose |
| Upload too large | Raise `MAX_UPLOAD_MB` and ensure proxy body limits allow it |
| MinIO connection errors | Check `MINIO_*` secrets match; wait for MinIO healthy before API |
