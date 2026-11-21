import Link from "next/link";
import { ToolIcon } from "@/components/ToolIcon";
import { CATEGORIES, TOOLS, type ToolDef } from "@/lib/tools";

const order: ToolDef["category"][] = ["pages", "annotate", "convert", "secure", "advanced"];

export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="hero-grid absolute inset-0 opacity-70" />
        <div className="relative mx-auto flex min-h-[70vh] w-full max-w-6xl flex-col justify-center px-4 py-16 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent)]">
            PDF Master
          </p>
          <h1 className="font-display mt-3 max-w-3xl text-5xl leading-[1.05] text-[var(--ink)] sm:text-6xl">
            Every PDF job, one workshop.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-[var(--muted)]">
            Merge, convert, protect, and annotate. Simple edits run in your browser; heavy
            conversions use a secure local API.
          </p>
          <div className="mt-8">
            <a href="#tools" className="btn-primary">
              Browse tools
            </a>
          </div>
        </div>
      </section>

      <section id="tools" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        {order.map((cat) => {
          const items = TOOLS.filter((t) => t.category === cat);
          return (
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
          );
        })}
      </section>
    </div>
  );
}
