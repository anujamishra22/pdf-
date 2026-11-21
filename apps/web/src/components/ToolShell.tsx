"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ToolIcon } from "@/components/ToolIcon";
import type { ToolDef } from "@/lib/tools";

type Props = {
  tool: ToolDef;
  children: ReactNode;
  sidebar?: ReactNode;
};

export function ToolShell({ tool, children, sidebar }: Props) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
        ← All tools
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="tool-icon mt-1" aria-hidden>
            <ToolIcon slug={tool.slug} className="h-6 w-6" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
              {tool.kind === "client" ? "Runs in your browser" : "Processed on server"}
            </p>
            <h1 className="font-display mt-1 text-3xl text-[var(--ink)] sm:text-4xl">{tool.name}</h1>
            <p className="mt-2 max-w-2xl text-[var(--muted)]">{tool.description}</p>
          </div>
        </div>
      </div>

      <div className={`mt-8 grid gap-6 ${sidebar ? "lg:grid-cols-[1fr_280px]" : ""}`}>
        <div className="panel space-y-6">{children}</div>
        {sidebar && <aside className="panel h-fit space-y-3 text-sm text-[var(--muted)]">{sidebar}</aside>}
      </div>
    </div>
  );
}
