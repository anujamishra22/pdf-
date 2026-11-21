"use client";

import { useMemo, useState } from "react";
import * as Diff from "diff";
import { FileDrop } from "@/components/FileDrop";
import { PageThumbnails } from "@/components/PageThumbnails";
import { ResultPreview } from "@/components/ResultPreview";
import { ToolShell } from "@/components/ToolShell";
import { postFileJob } from "@/lib/api";
import { pdfBlob } from "@/lib/download";
import {
  addPageNumbers,
  addTextAndImage,
  addWatermark,
  comparePdfText,
  createFormFields,
  deletePages,
  extractPages,
  imagesToPdf,
  mergePdfs,
  pdfToJpgZip,
  rearrangePages,
  rotatePdf,
  splitPdf,
  zipPdfParts,
} from "@/lib/pdf/ops";
import type { ToolDef } from "@/lib/tools";

type Props = { tool: ToolDef };

type ResultFile = {
  blob: Blob;
  filename: string;
};

export function ToolRunner({ tool }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ResultFile | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [watermark, setWatermark] = useState("CONFIDENTIAL");
  const [pageFormat, setPageFormat] = useState("Page {n} of {total}");
  const [pagePosition, setPagePosition] = useState<"bottom-center" | "bottom-right" | "top-center">(
    "bottom-center",
  );
  const [overlayText, setOverlayText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [quality, setQuality] = useState("ebook");
  const [fieldName, setFieldName] = useState("full_name");
  const [fieldType, setFieldType] = useState<"text" | "checkbox">("text");
  const [diffHtml, setDiffHtml] = useState<string | null>(null);

  const primary = files[0] ?? null;
  const needsPages = ["extract", "delete-pages", "rearrange"].includes(tool.slug);

  const sidebar = useMemo(() => {
    if (tool.kind === "client") {
      return (
        <>
          <p className="font-semibold text-[var(--ink)]">Privacy</p>
          <p>This tool runs entirely in your browser. Files are not uploaded.</p>
        </>
      );
    }
    return (
      <>
        <p className="font-semibold text-[var(--ink)]">Server processing</p>
        <p>
          Files go to a private MinIO bucket (no public URL). Only this API can read them, then
          objects are deleted after the job. Do not upload data you cannot share with your own host.
        </p>
      </>
    );
  }, [tool.kind]);

  function showResult(blob: Blob, filename: string) {
    setResult({ blob, filename });
    setMessage("Preview ready — download when you’re happy with it.");
  }

  async function run() {
    setBusy(true);
    setError(null);
    setMessage(null);
    setDiffHtml(null);
    setResult(null);
    try {
      switch (tool.slug) {
        case "merge": {
          if (files.length < 2) throw new Error("Add at least two PDFs");
          const bytes = await mergePdfs(files);
          showResult(pdfBlob(bytes), "merged.pdf");
          break;
        }
        case "split": {
          if (!primary) throw new Error("Choose a PDF");
          const parts = await splitPdf(primary);
          const zip = await zipPdfParts(parts);
          showResult(zip, "split-pages.zip");
          break;
        }
        case "rotate": {
          if (!primary) throw new Error("Choose a PDF");
          const bytes = await rotatePdf(primary, angle);
          showResult(pdfBlob(bytes), "rotated.pdf");
          break;
        }
        case "extract": {
          if (!primary) throw new Error("Choose a PDF");
          if (selected.length === 0) throw new Error("Select pages to extract");
          const bytes = await extractPages(primary, selected);
          showResult(pdfBlob(bytes), "extracted.pdf");
          break;
        }
        case "delete-pages": {
          if (!primary) throw new Error("Choose a PDF");
          if (selected.length === 0) throw new Error("Select pages to delete");
          const bytes = await deletePages(primary, selected);
          showResult(pdfBlob(bytes), "deleted-pages.pdf");
          break;
        }
        case "rearrange": {
          if (!primary) throw new Error("Choose a PDF");
          if (order.length === 0) throw new Error("Wait for pages to load");
          const bytes = await rearrangePages(primary, order);
          showResult(pdfBlob(bytes), "rearranged.pdf");
          break;
        }
        case "page-numbers": {
          if (!primary) throw new Error("Choose a PDF");
          const bytes = await addPageNumbers(primary, {
            format: pageFormat,
            position: pagePosition,
          });
          showResult(pdfBlob(bytes), "page-numbers.pdf");
          break;
        }
        case "watermark": {
          if (!primary) throw new Error("Choose a PDF");
          if (!watermark.trim()) throw new Error("Enter watermark text");
          const bytes = await addWatermark(primary, watermark.trim());
          showResult(pdfBlob(bytes), "watermarked.pdf");
          break;
        }
        case "jpg-to-pdf": {
          if (files.length === 0) throw new Error("Add at least one image");
          const bytes = await imagesToPdf(files);
          showResult(pdfBlob(bytes), "images.pdf");
          break;
        }
        case "pdf-to-jpg": {
          if (!primary) throw new Error("Choose a PDF");
          const zip = await pdfToJpgZip(primary);
          showResult(zip, "pages-jpg.zip");
          break;
        }
        case "add-content": {
          if (!primary) throw new Error("Choose a PDF");
          if (!overlayText && !imageFile) throw new Error("Add text and/or an image");
          const bytes = await addTextAndImage(primary, {
            text: overlayText || undefined,
            imageFile,
            textX: 50,
            textY: 60,
            imageX: 50,
            imageY: 100,
          });
          showResult(pdfBlob(bytes), "annotated.pdf");
          break;
        }
        case "forms": {
          if (!primary) throw new Error("Choose a PDF");
          const bytes = await createFormFields(primary, [
            { name: fieldName || "field_1", type: fieldType, x: 72, y: 700 },
          ]);
          showResult(pdfBlob(bytes), "form.pdf");
          break;
        }
        case "compare": {
          if (files.length < 2) throw new Error("Upload two PDFs to compare");
          const { a, b } = await comparePdfText(files[0], files[1]);
          const parts = Diff.diffLines(a, b);
          const html = parts
            .map((part) => {
              const cls = part.added
                ? "bg-emerald-100 text-emerald-900"
                : part.removed
                  ? "bg-rose-100 text-rose-900"
                  : "text-[var(--ink)]";
              return `<span class="${cls}">${escapeHtml(part.value)}</span>`;
            })
            .join("");
          setDiffHtml(html);
          setMessage("Comparison ready below.");
          break;
        }
        case "compress": {
          if (!primary) throw new Error("Choose a PDF");
          const form = new FormData();
          form.append("file", primary);
          form.append("quality", quality);
          const { blob, filename } = await postFileJob("/api/compress", form);
          showResult(blob, filename);
          break;
        }
        case "repair": {
          if (!primary) throw new Error("Choose a PDF");
          const form = new FormData();
          form.append("file", primary);
          const { blob, filename } = await postFileJob("/api/repair", form);
          showResult(blob, filename);
          break;
        }
        case "protect": {
          if (!primary) throw new Error("Choose a PDF");
          if (!password) throw new Error("Enter a password");
          const form = new FormData();
          form.append("file", primary);
          form.append("password", password);
          const { blob, filename } = await postFileJob("/api/protect", form);
          showResult(blob, filename);
          break;
        }
        case "unlock": {
          if (!primary) throw new Error("Choose a PDF");
          if (!password) throw new Error("Enter the PDF password");
          const form = new FormData();
          form.append("file", primary);
          form.append("password", password);
          const { blob, filename } = await postFileJob("/api/unlock", form);
          showResult(blob, filename);
          break;
        }
        case "word-to-pdf": {
          if (!primary) throw new Error("Choose a Word document");
          const form = new FormData();
          form.append("file", primary);
          const { blob, filename } = await postFileJob("/api/convert/word-to-pdf", form);
          showResult(blob, filename);
          break;
        }
        case "pdf-to-word": {
          if (!primary) throw new Error("Choose a PDF");
          const form = new FormData();
          form.append("file", primary);
          const { blob, filename } = await postFileJob("/api/convert/pdf-to-word", form);
          showResult(blob, filename);
          break;
        }
        case "pdf-to-excel": {
          if (!primary) throw new Error("Choose a PDF");
          const form = new FormData();
          form.append("file", primary);
          const { blob, filename } = await postFileJob("/api/convert/pdf-to-excel", form);
          showResult(blob, filename);
          break;
        }
        default:
          throw new Error("Unknown tool");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolShell tool={tool} sidebar={sidebar}>
      <FileDrop
        accept={tool.accept}
        multiple={Boolean(tool.multiple) || tool.slug === "compare"}
        files={files}
        onChange={(next) => {
          setFiles(next);
          setSelected([]);
          setOrder([]);
          setDiffHtml(null);
          setResult(null);
          setMessage(null);
        }}
      />

      {tool.slug === "rotate" && (
        <label className="block text-sm">
          <span className="font-medium text-[var(--ink)]">Rotation</span>
          <select
            className="field mt-1"
            value={angle}
            onChange={(e) => setAngle(Number(e.target.value) as 90 | 180 | 270)}
          >
            <option value={90}>90°</option>
            <option value={180}>180°</option>
            <option value={270}>270°</option>
          </select>
        </label>
      )}

      {tool.slug === "page-numbers" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-[var(--ink)]">Format</span>
            <input
              className="field mt-1"
              value={pageFormat}
              onChange={(e) => setPageFormat(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-[var(--ink)]">Position</span>
            <select
              className="field mt-1"
              value={pagePosition}
              onChange={(e) =>
                setPagePosition(e.target.value as "bottom-center" | "bottom-right" | "top-center")
              }
            >
              <option value="bottom-center">Bottom center</option>
              <option value="bottom-right">Bottom right</option>
              <option value="top-center">Top center</option>
            </select>
          </label>
        </div>
      )}

      {tool.slug === "watermark" && (
        <label className="block text-sm">
          <span className="font-medium text-[var(--ink)]">Watermark text</span>
          <input
            className="field mt-1"
            value={watermark}
            onChange={(e) => setWatermark(e.target.value)}
          />
        </label>
      )}

      {tool.slug === "add-content" && (
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="font-medium text-[var(--ink)]">Text overlay</span>
            <input
              className="field mt-1"
              value={overlayText}
              onChange={(e) => setOverlayText(e.target.value)}
              placeholder="Hello from PDF Master"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-[var(--ink)]">Image overlay (optional)</span>
            <input
              className="field mt-1"
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
      )}

      {tool.slug === "forms" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-[var(--ink)]">Field name</span>
            <input
              className="field mt-1"
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-[var(--ink)]">Field type</span>
            <select
              className="field mt-1"
              value={fieldType}
              onChange={(e) => setFieldType(e.target.value as "text" | "checkbox")}
            >
              <option value="text">Text</option>
              <option value="checkbox">Checkbox</option>
            </select>
          </label>
        </div>
      )}

      {(tool.slug === "protect" || tool.slug === "unlock") && (
        <label className="block text-sm">
          <span className="font-medium text-[var(--ink)]">Password</span>
          <input
            className="field mt-1"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </label>
      )}

      {tool.slug === "compress" && (
        <label className="block text-sm">
          <span className="font-medium text-[var(--ink)]">Quality</span>
          <select className="field mt-1" value={quality} onChange={(e) => setQuality(e.target.value)}>
            <option value="screen">Screen (smallest)</option>
            <option value="ebook">Ebook (balanced)</option>
            <option value="printer">Printer</option>
            <option value="prepress">Prepress (largest)</option>
          </select>
        </label>
      )}

      {(tool.slug === "pdf-to-word" || tool.slug === "pdf-to-excel") && (
        <p className="rounded-lg bg-[var(--wash)] px-3 py-2 text-sm text-[var(--muted)]">
          Office conversion is best-effort and may lose layout fidelity.
        </p>
      )}

      {needsPages && primary && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-[var(--ink)]">
            {tool.slug === "rearrange"
              ? "Drag pages to reorder"
              : tool.slug === "delete-pages"
                ? "Select pages to delete"
                : "Select pages to keep"}
          </p>
          <PageThumbnails
            file={primary}
            mode={tool.slug === "rearrange" ? "reorder" : "select"}
            selected={selected}
            order={order}
            onSelectedChange={setSelected}
            onOrderChange={setOrder}
          />
        </div>
      )}

      {diffHtml && (
        <pre
          className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-[var(--line)] bg-white p-4 text-xs leading-relaxed"
          dangerouslySetInnerHTML={{ __html: diffHtml }}
        />
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
      {message && <p className="text-sm text-emerald-800">{message}</p>}

      <button type="button" className="btn-primary" disabled={busy || files.length === 0} onClick={run}>
        {busy ? "Working…" : `Run ${tool.name}`}
      </button>

      {result && (
        <ResultPreview
          blob={result.blob}
          filename={result.filename}
          onClear={() => {
            setResult(null);
            setMessage(null);
          }}
        />
      )}
    </ToolShell>
  );
}

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
