import type { ReactNode } from "react";

type Props = {
  slug: string;
  className?: string;
};

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function IconFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className ?? "h-6 w-6"}
      xmlns="http://www.w3.org/2000/svg"
    >
      {children}
    </svg>
  );
}

export function ToolIcon({ slug, className }: Props) {
  switch (slug) {
    case "merge":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M8 4h5l3 3v13H8z" />
          <path {...stroke} d="M11 4v4h4" />
          <path {...stroke} d="M4 10h4M4 14h4M6 10v4" />
        </IconFrame>
      );
    case "split":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 4h5l3 3v13H7z" />
          <path {...stroke} d="M10 4v4h4" />
          <path {...stroke} d="M15 11h5M17.5 8.5 20 11l-2.5 2.5" />
        </IconFrame>
      );
    case "compress":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M8 3h8v18H8z" />
          <path {...stroke} d="M11 8v8M8.5 10.5 11 8l2.5 2.5M8.5 13.5 11 16l2.5-2.5" />
        </IconFrame>
      );
    case "rotate":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 5h7l3 3v11H7z" />
          <path {...stroke} d="M10 5v3h3" />
          <path {...stroke} d="M16.5 9.5a4.5 4.5 0 1 1-1.2-3.1" />
          <path {...stroke} d="M16.5 4.8v2.8h-2.8" />
        </IconFrame>
      );
    case "extract":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M6 4h7l3 3v13H6z" />
          <path {...stroke} d="M9 4v4h4" />
          <path {...stroke} d="M9 12h5M9 15h3" />
          <path {...stroke} d="M17 14v5M14.5 16.5 17 19l2.5-2.5" />
        </IconFrame>
      );
    case "delete-pages":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 4h7l3 3v13H7z" />
          <path {...stroke} d="M10 4v4h4" />
          <path {...stroke} d="M10 12l4 4M14 12l-4 4" />
        </IconFrame>
      );
    case "rearrange":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M5 7h10M5 12h10M5 17h10" />
          <path {...stroke} d="M17 5v4M17 15v4M15 7l2-2 2 2M15 17l2 2 2-2" />
        </IconFrame>
      );
    case "page-numbers":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 3h7l3 3v15H7z" />
          <path {...stroke} d="M10 3v4h4" />
          <path {...stroke} d="M10 14h4M12 12v4" />
        </IconFrame>
      );
    case "watermark":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 3h7l3 3v15H7z" />
          <path {...stroke} d="M10 3v4h4" />
          <path {...stroke} d="M9 16l6-7" />
          <path {...stroke} d="M9.5 12.5h5" opacity={0.5} />
        </IconFrame>
      );
    case "add-content":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 3h7l3 3v15H7z" />
          <path {...stroke} d="M10 3v4h4" />
          <path {...stroke} d="M10 11h4M10 14h2.5" />
          <path {...stroke} d="M16 16h4M18 14v4" />
        </IconFrame>
      );
    case "forms":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 3h7l3 3v15H7z" />
          <path {...stroke} d="M10 3v4h4" />
          <path {...stroke} d="M9.5 11.5h5v2.5h-5z" />
          <path {...stroke} d="M9.5 16h1.8v1.8H9.5z" />
          <path {...stroke} d="M12.5 16.9h3" />
        </IconFrame>
      );
    case "jpg-to-pdf":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M4 7h8v10H4z" />
          <path {...stroke} d="M6 12l1.5-2 1.5 2 1.2-1.5L12 13" />
          <circle {...stroke} cx={6.5} cy={9.5} r={0.8} />
          <path {...stroke} d="M13 12h2l3 3v5H13z" />
          <path {...stroke} d="M15 12v3h3" />
        </IconFrame>
      );
    case "pdf-to-jpg":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M4 5h7l3 3v10H4z" />
          <path {...stroke} d="M7 5v4h4" />
          <path {...stroke} d="M14 10h6v9h-6z" />
          <path {...stroke} d="M15.5 15l1.3-1.7 1.3 1.7 1.1-1.3L20 16" />
          <circle {...stroke} cx={15.8} cy={12.5} r={0.7} />
        </IconFrame>
      );
    case "word-to-pdf":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M4 6h8v12H4z" />
          <path {...stroke} d="M6 9l1.2 6L9 11l1.8 4L12 9" />
          <path {...stroke} d="M13 11h2l3 3v6H13z" />
          <path {...stroke} d="M15 11v3h3" />
        </IconFrame>
      );
    case "pdf-to-word":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M4 5h7l3 3v10H4z" />
          <path {...stroke} d="M7 5v4h4" />
          <path {...stroke} d="M14 8h6v12h-6z" />
          <path {...stroke} d="M15.5 12l1.1 5 1.5-3.5 1.5 3.5 1.1-5" />
        </IconFrame>
      );
    case "pdf-to-excel":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M4 5h7l3 3v10H4z" />
          <path {...stroke} d="M7 5v4h4" />
          <path {...stroke} d="M14 9h6v10h-6z" />
          <path {...stroke} d="M14 13h6M17 9v10" />
        </IconFrame>
      );
    case "protect":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 11h10v9H7z" />
          <path {...stroke} d="M9 11V8a3 3 0 0 1 6 0v3" />
          <path {...stroke} d="M12 14.5v2.5" />
        </IconFrame>
      );
    case "unlock":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 11h10v9H7z" />
          <path {...stroke} d="M9 11V8a3 3 0 0 1 5.5-1.5" />
          <path {...stroke} d="M12 14.5v2.5" />
        </IconFrame>
      );
    case "compare":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M4 5h7v14H4z" />
          <path {...stroke} d="M13 5h7v14h-7z" />
          <path {...stroke} d="M6 9h3M6 12h3M15 9h3M15 12h2" />
        </IconFrame>
      );
    case "repair":
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 4h7l3 3v13H7z" />
          <path {...stroke} d="M10 4v4h4" />
          <path {...stroke} d="M14.5 12.2a2.2 2.2 0 1 0-2.1 2.9L15 18" />
        </IconFrame>
      );
    default:
      return (
        <IconFrame className={className}>
          <path {...stroke} d="M7 3h7l3 3v15H7z" />
          <path {...stroke} d="M10 3v4h4" />
        </IconFrame>
      );
  }
}
