"use client";

import { useEffect, useState } from "react";
import { fileToBytes } from "@/lib/download";
import { loadPdf, renderPageThumbnail } from "@/lib/pdf/pdfjs";

export type PageItem = {
  index: number;
  url: string;
};

type Props = {
  file: File | null;
  selected?: number[];
  order?: number[];
  mode?: "select" | "reorder";
  onSelectedChange?: (indices: number[]) => void;
  onOrderChange?: (order: number[]) => void;
};

export function PageThumbnails({
  file,
  selected = [],
  order,
  mode = "select",
  onSelectedChange,
  onOrderChange,
}: Props) {
  const [pages, setPages] = useState<PageItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!file) {
        setPages([]);
        return;
      }
      setPages([]);
      setError(null);
      try {
        const bytes = await fileToBytes(file);
        const pdf = await loadPdf(bytes);
        const items: PageItem[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const url = await renderPageThumbnail(pdf, i);
          if (cancelled) return;
          items.push({ index: i - 1, url });
        }
        if (!cancelled) {
          setPages(items);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to render pages");
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Keep parent `order` in sync whenever thumbnails are ready.
  // Display already falls back to natural order, but Run uses parent state —
  // without this, rearrange can show all pages yet still say "Wait for pages to load".
  useEffect(() => {
    if (pages.length === 0 || !onOrderChange) return;
    if (order && order.length === pages.length) return;
    onOrderChange(pages.map((p) => p.index));
  }, [pages, order, onOrderChange]);

  const displayOrder = order && order.length === pages.length ? order : pages.map((p) => p.index);
  const byIndex = new Map(pages.map((p) => [p.index, p]));

  function toggle(index: number) {
    if (!onSelectedChange) return;
    if (selected.includes(index)) onSelectedChange(selected.filter((i) => i !== index));
    else onSelectedChange([...selected, index].sort((a, b) => a - b));
  }

  function onDrop(targetPos: number) {
    if (dragIndex === null || !onOrderChange) return;
    const next = [...displayOrder];
    const fromPos = next.indexOf(dragIndex);
    if (fromPos < 0) return;
    next.splice(fromPos, 1);
    next.splice(targetPos, 0, dragIndex);
    onOrderChange(next);
    setDragIndex(null);
  }

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!file) return null;
  if (pages.length === 0) return <p className="text-sm text-[var(--muted)]">Loading pages…</p>;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {displayOrder.map((pageIndex, pos) => {
        const page = byIndex.get(pageIndex);
        if (!page) return null;
        const isSelected = selected.includes(pageIndex);
        return (
          <div
            key={`${pageIndex}-${pos}`}
            draggable={mode === "reorder"}
            onDragStart={() => setDragIndex(pageIndex)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => onDrop(pos)}
            onClick={() => mode === "select" && toggle(pageIndex)}
            className={`cursor-pointer rounded-xl border bg-white p-2 shadow-sm transition ${
              isSelected ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/30" : "border-[var(--line)]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={page.url} alt={`Page ${pageIndex + 1}`} className="w-full rounded-md" />
            <p className="mt-2 text-center text-xs text-[var(--muted)]">Page {pageIndex + 1}</p>
          </div>
        );
      })}
    </div>
  );
}
