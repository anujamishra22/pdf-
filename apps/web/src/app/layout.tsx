import type { Metadata } from "next";
import { Fraunces, Sora } from "next/font/google";
import "./globals.css";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PDF Master",
  description: "Hybrid PDF toolkit — merge, convert, protect, and more.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sora.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-[var(--line)]/70 bg-white/50 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <a href="/" className="font-display text-xl text-[var(--ink)]">
              PDF Master
            </a>
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--muted)]">
              Hybrid toolkit
            </span>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[var(--line)]/70 py-6 text-center text-xs text-[var(--muted)]">
          Browser tools stay local. Server tools use ephemeral processing.
        </footer>
      </body>
    </html>
  );
}
