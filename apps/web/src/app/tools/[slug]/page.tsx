import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ToolRunner } from "@/components/ToolRunner";
import { TOOLS, getTool } from "@/lib/tools";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

async function ToolPageBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();
  return <ToolRunner tool={tool} />;
}

export default function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-[var(--muted)]">Loading tool…</div>
      }
    >
      <ToolPageBody params={params} />
    </Suspense>
  );
}
