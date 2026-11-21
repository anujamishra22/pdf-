export type ToolKind = "client" | "server";

export type ToolDef = {
  slug: string;
  name: string;
  description: string;
  kind: ToolKind;
  category: "pages" | "annotate" | "convert" | "secure" | "advanced";
  accept: string;
  multiple?: boolean;
};

export const TOOLS: ToolDef[] = [
  {
    slug: "merge",
    name: "Merge PDF",
    description: "Combine multiple PDFs into one file.",
    kind: "client",
    category: "pages",
    accept: "application/pdf",
    multiple: true,
  },
  {
    slug: "split",
    name: "Split PDF",
    description: "Split a PDF into separate page files.",
    kind: "client",
    category: "pages",
    accept: "application/pdf",
  },
  {
    slug: "compress",
    name: "Compress PDF",
    description: "Reduce PDF file size on the server.",
    kind: "server",
    category: "advanced",
    accept: "application/pdf",
  },
  {
    slug: "rotate",
    name: "Rotate PDF",
    description: "Rotate pages by 90°, 180°, or 270°.",
    kind: "client",
    category: "pages",
    accept: "application/pdf",
  },
  {
    slug: "extract",
    name: "Extract pages",
    description: "Keep only the pages you select.",
    kind: "client",
    category: "pages",
    accept: "application/pdf",
  },
  {
    slug: "delete-pages",
    name: "Delete pages",
    description: "Remove selected pages from a PDF.",
    kind: "client",
    category: "pages",
    accept: "application/pdf",
  },
  {
    slug: "page-numbers",
    name: "Add page numbers",
    description: "Stamp page numbers on every page.",
    kind: "client",
    category: "annotate",
    accept: "application/pdf",
  },
  {
    slug: "watermark",
    name: "Add watermark",
    description: "Overlay text watermark across pages.",
    kind: "client",
    category: "annotate",
    accept: "application/pdf",
  },
  {
    slug: "jpg-to-pdf",
    name: "JPG to PDF",
    description: "Convert images into a single PDF.",
    kind: "client",
    category: "convert",
    accept: "image/jpeg,image/png,image/jpg,image/webp",
    multiple: true,
  },
  {
    slug: "pdf-to-jpg",
    name: "PDF to JPG",
    description: "Export each PDF page as a JPG image.",
    kind: "client",
    category: "convert",
    accept: "application/pdf",
  },
  {
    slug: "protect",
    name: "Protect PDF",
    description: "Encrypt a PDF with a password.",
    kind: "server",
    category: "secure",
    accept: "application/pdf",
  },
  {
    slug: "unlock",
    name: "Unlock PDF",
    description: "Remove password protection when you know it.",
    kind: "server",
    category: "secure",
    accept: "application/pdf",
  },
  {
    slug: "add-content",
    name: "Add text & images",
    description: "Place text or an image onto PDF pages.",
    kind: "client",
    category: "annotate",
    accept: "application/pdf",
  },
  {
    slug: "rearrange",
    name: "Rearrange pages",
    description: "Drag pages into a new order.",
    kind: "client",
    category: "pages",
    accept: "application/pdf",
  },
  {
    slug: "compare",
    name: "Compare PDF text",
    description: "Diff the extracted text of two PDFs.",
    kind: "client",
    category: "advanced",
    accept: "application/pdf",
    multiple: true,
  },
  {
    slug: "word-to-pdf",
    name: "Word to PDF",
    description: "Convert Word documents to PDF via LibreOffice.",
    kind: "server",
    category: "convert",
    accept:
      ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  {
    slug: "pdf-to-word",
    name: "PDF to Word",
    description: "Basic PDF → DOCX conversion (lossy).",
    kind: "server",
    category: "convert",
    accept: "application/pdf",
  },
  {
    slug: "pdf-to-excel",
    name: "PDF to Excel",
    description: "Basic PDF → XLSX conversion (best-effort tables).",
    kind: "server",
    category: "convert",
    accept: "application/pdf",
  },
  {
    slug: "repair",
    name: "Repair PDF",
    description: "Attempt to fix a damaged PDF.",
    kind: "server",
    category: "advanced",
    accept: "application/pdf",
  },
  {
    slug: "forms",
    name: "Create PDF forms",
    description: "Add fillable text and checkbox fields.",
    kind: "client",
    category: "annotate",
    accept: "application/pdf",
  },
];

export const CATEGORIES: Record<ToolDef["category"], string> = {
  pages: "Page tools",
  annotate: "Annotate",
  convert: "Convert",
  secure: "Security",
  advanced: "Advanced",
};

export function getTool(slug: string): ToolDef | undefined {
  return TOOLS.find((t) => t.slug === slug);
}
