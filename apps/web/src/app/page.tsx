import { ToolsCatalog } from "@/components/ToolsCatalog";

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

      <ToolsCatalog />
    </div>
  );
}
