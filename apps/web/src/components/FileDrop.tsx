"use client";

import { useCallback, useRef, useState } from "react";

type Props = {
  accept: string;
  multiple?: boolean;
  files: File[];
  onChange: (files: File[]) => void;
  label?: string;
};

export function FileDrop({
  accept,
  multiple = false,
  files,
  onChange,
  label = "Drop files here or click to browse",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const take = useCallback(
    (list: FileList | null) => {
      if (!list || list.length === 0) return;
      const next = Array.from(list);
      onChange(multiple ? [...files, ...next] : next.slice(0, 1));
    },
    [files, multiple, onChange],
  );

  return (
    <div className="space-y-3">
      <button
        type="button"
        className={`dropzone ${dragging ? "dropzone-active" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          take(e.dataTransfer.files);
        }}
      >
        <span className="text-sm font-medium text-[var(--ink)]">{label}</span>
        <span className="mt-1 text-xs text-[var(--muted)]">
          {accept.includes("pdf") ? "PDF" : "Supported"} files · stays private when processed in browser
        </span>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => take(e.target.files)}
        />
      </button>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--line)] bg-white/70 px-3 py-2 text-sm"
            >
              <span className="truncate font-medium text-[var(--ink)]">{f.name}</span>
              <span className="shrink-0 text-xs text-[var(--muted)]">
                {(f.size / 1024).toFixed(1)} KB
              </span>
              <button
                type="button"
                className="text-xs text-[var(--accent)] underline"
                onClick={() => onChange(files.filter((_, idx) => idx !== i))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
