/**
 * Empty / unset → same-origin `/api/...` (Coolify gateway via Caddy).
 * Local dev can set NEXT_PUBLIC_API_URL=http://localhost:8000
 */
function resolveApiBase(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (raw === undefined || raw === null) {
    // Browser production default: same origin. SSR/build without env also OK.
    if (typeof window !== "undefined") return "";
    return process.env.NODE_ENV === "development" ? "http://localhost:8000" : "";
  }
  const trimmed = raw.trim().replace(/\/$/, "");
  if (trimmed === "" || trimmed === "/") return "";
  return trimmed;
}

const API_BASE = resolveApiBase();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function postFileJob(
  path: string,
  form: FormData,
): Promise<{ blob: Blob; filename: string }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      body: form,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the API. Start Docker Desktop, then run: docker compose -f docker-compose.yml -f docker-compose.local.yml up --build",
      0,
    );
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
      if (typeof detail !== "string") {
        detail = JSON.stringify(detail);
      }
    } catch {
      if (res.status === 409) {
        detail =
          "API unreachable (got 409 from Next.js). Start the FastAPI/Docker stack, then retry.";
      } else if (res.status === 500) {
        detail =
          "API error (500). If Docker isn’t running, start it and bring the compose stack up, then retry.";
      } else if (res.status === 502 || res.status === 503 || res.status === 504) {
        detail = "API is down or starting up. Check Docker / uvicorn, then retry.";
      }
    }
    throw new ApiError(detail, res.status);
  }

  const blob = await res.blob();
  return { blob, filename: filenameFromResponse(res, path) };
}

function filenameFromResponse(res: Response, path: string): string {
  const disposition = res.headers.get("content-disposition") || "";
  const utf8 = /filename\*=(?:UTF-8''|utf-8'')([^;]+)/i.exec(disposition);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* fall through */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  if (plain?.[1]) return plain[1].trim();

  const type = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const byType: Record<string, string> = {
    "application/pdf": "download.pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "download.docx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "download.xlsx",
    "application/zip": "download.zip",
  };
  if (byType[type]) return byType[type];

  if (/word-to-pdf|compress|repair|protect|unlock/i.test(path)) return "download.pdf";
  if (/pdf-to-word/i.test(path)) return "download.docx";
  if (/pdf-to-excel/i.test(path)) return "download.xlsx";
  return "download.bin";
}

export { API_BASE };
