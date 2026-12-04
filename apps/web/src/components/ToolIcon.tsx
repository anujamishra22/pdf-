import type { LucideIcon } from "lucide-react";
import {
  Combine,
  Split,
  RotateCw,
  Scissors,
  Trash2,
  Hash,
  Stamp,
  ImageDown,
  FileImage,
  FileType,
  FileText,
  Sheet,
  Lock,
  Unlock,
  ArrowDownUp,
  Wrench,
  FileDown,
  File,
} from "lucide-react";

type Props = {
  slug: string;
  className?: string;
};

const ICONS: Record<string, LucideIcon> = {
  merge: Combine,
  split: Split,
  rotate: RotateCw,
  extract: Scissors,
  "delete-pages": Trash2,
  rearrange: ArrowDownUp,
  "page-numbers": Hash,
  watermark: Stamp,
  "jpg-to-pdf": ImageDown,
  "pdf-to-jpg": FileImage,
  "word-to-pdf": FileType,
  "pdf-to-word": FileText,
  "pdf-to-excel": Sheet,
  protect: Lock,
  unlock: Unlock,
  compress: FileDown,
  repair: Wrench,
};

export function ToolIcon({ slug, className }: Props) {
  const Icon = ICONS[slug] ?? File;
  return <Icon className={className ?? "h-6 w-6"} strokeWidth={1.75} aria-hidden />;
}
