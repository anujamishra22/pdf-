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
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
      if (typeof detail !== "string") {
        detail = JSON.stringify(detail);
      }
    } catch {
      /* ignore */
    }
    throw new ApiError(detail, res.status);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  const filename = match?.[1] || "download.bin";
  return { blob, filename };
}

export { API_BASE };
