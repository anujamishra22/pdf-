"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ToolIcon } from "@/components/ToolIcon";
import { CATEGORIES, TOOLS, type ToolDef } from "@/lib/tools";

const ORDER: ToolDef["category"][] = ["pages", "annotate", "convert", "secure", "advanced"];

function matchesQuery(tool: ToolDef, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    tool.name,
    tool.description,
    tool.slug,
    tool.kind,
    CATEGORIES[tool.category],
  ]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((token) => haystack.includes(token));
}

export function ToolsCatalog() {
  const [query, setQuery] = useState("");

  const grouped = useMemo(() => {
    return ORDER.map((cat) => ({
      cat,
      items: TOOLS.filter((t) => t.category === cat && matchesQuery(t, query)),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  const totalMatches = grouped.reduce((sum, g) => sum + g.items.length, 0);
  const searching = query.trim().length > 0;

  return (
    <section id="tools" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
      <div className="mb-8">
        <label htmlFor="tool-search" className="sr-only">
          Search tools
        </label>
        <div className="relative max-w-xl">
          <span
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--muted)]"
            aria-hidden
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
            </svg>
          </span>
          <input
            id="tool-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools — merge, compress, Word to PDF…"
            autoComplete="off"
            className="field field-search"
          />
          {searching && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute inset-y-0 right-2 my-auto h-8 rounded-md px-2 text-sm text-[var(--muted)] hover:text-[var(--ink)]"
              aria-label="Clear search"
            >
              Clear
            </button>
          )}
        </div>
        {searching && (
          <p className="mt-2 text-sm text-[var(--muted)]" aria-live="polite">
            {totalMatches === 0
              ? `No tools match “${query.trim()}”`
              : `${totalMatches} tool${totalMatches === 1 ? "" : "s"} found`}
          </p>
        )}
      </div>

      {grouped.map(({ cat, items }) => (
        <div key={cat} className="mb-10">
          <h2 className="font-display text-2xl text-[var(--ink)]">{CATEGORIES[cat]}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((tool) => (
              <Link key={tool.slug} href={`/tools/${tool.slug}`} className="tool-card">
                <div className="flex items-start gap-3">
                  <span className="tool-icon" aria-hidden>
                    <ToolIcon slug={tool.slug} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-[var(--ink)]">{tool.name}</h3>
                      <span className="shrink-0 rounded-full bg-[var(--wash)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                        {tool.kind}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">{tool.description}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
