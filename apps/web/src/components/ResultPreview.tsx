"use client";

import { useEffect, useState } from "react";
import { downloadBlob } from "@/lib/download";
import { loadPdf, renderPageThumbnail } from "@/lib/pdf/pdfjs";

type Props = {
  blob: Blob;
  filename: string;
  onClear?: () => void;
};

export function ResultPreview({ blob, filename, onClear }: Props) {
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unsupported">("loading");
  const [error, setError] = useState<string | null>(null);

  const isPdf =
    blob.type === "application/pdf" || filename.toLowerCase().endsWith(".pdf");

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setThumbs([]);
      setPageCount(null);
      setError(null);

      if (!isPdf) {
        setStatus("unsupported");
        return;
      }

      setStatus("loading");
      try {
        const data = new Uint8Array(await blob.arrayBuffer());
        const pdf = await loadPdf(data);
        if (cancelled) return;
        setPageCount(pdf.numPages);
        const max = Math.min(pdf.numPages, 8);
        const next: string[] = [];
        for (let i = 1; i <= max; i++) {
          next.push(await renderPageThumbnail(pdf, i, 200));
        }
        if (!cancelled) {
          setThumbs(next);
          setStatus("ready");
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? e.message
              : "Preview unavailable (file may be encrypted)",
          );
          setStatus("unsupported");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [blob, isPdf]);

  return (
    <section className="space-y-4 rounded-xl border border-[var(--accent)]/25 bg-[var(--wash)]/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
            Preview
          </p>
          <h2 className="mt-1 font-semibold text-[var(--ink)]">{filename}</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {(blob.size / 1024).toFixed(1)} KB
            {pageCount != null ? ` · ${pageCount} page${pageCount === 1 ? "" : "s"}` : ""}
            {pageCount != null && pageCount > thumbs.length
              ? ` · showing first ${thumbs.length}`
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary"
            onClick={() => downloadBlob(blob, filename)}
          >
            Download
          </button>
          {onClear && (
            <button
              type="button"
              className="rounded-full border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)]"
              onClick={onClear}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {status === "loading" && (
        <p className="text-sm text-[var(--muted)]">Rendering preview…</p>
      )}

      {error && <p className="text-sm text-[var(--muted)]">{error}</p>}

      {status === "ready" && thumbs.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {thumbs.map((src, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-lg border border-[var(--line)] bg-white p-2 shadow-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Preview page ${i + 1}`} className="w-full rounded" />
              <p className="mt-1 text-center text-[11px] text-[var(--muted)]">Page {i + 1}</p>
            </div>
          ))}
        </div>
      )}

      {isPdf && previewUrl && status !== "loading" && (
        <div className="overflow-hidden rounded-lg border border-[var(--line)] bg-white">
          <iframe
            title="PDF preview"
            src={`${previewUrl}#toolbar=0`}
            className="h-[420px] w-full"
          />
        </div>
      )}

      {!isPdf && status === "unsupported" && (
        <p className="text-sm text-[var(--muted)]">
          Page preview is available for PDFs. Your file is ready to download.
        </p>
      )}
    </section>
  );
}
