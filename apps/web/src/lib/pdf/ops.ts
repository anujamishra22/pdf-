import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import JSZip from "jszip";
import { fileToBytes } from "@/lib/download";
import { extractText, loadPdf, renderPageToJpeg } from "@/lib/pdf/pdfjs";

export async function mergePdfs(files: File[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const file of files) {
    const bytes = await fileToBytes(file);
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = await out.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

export async function splitPdf(file: File): Promise<{ name: string; bytes: Uint8Array }[]> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const results: { name: string; bytes: Uint8Array }[] = [];
  for (let i = 0; i < doc.getPageCount(); i++) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(doc, [i]);
    single.addPage(page);
    results.push({ name: `page-${i + 1}.pdf`, bytes: await single.save() });
  }
  return results;
}

export async function rotatePdf(
  file: File,
  angle: 90 | 180 | 270,
  pageIndices?: number[],
): Promise<Uint8Array> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const indices = pageIndices ?? doc.getPageIndices();
  for (const i of indices) {
    const page = doc.getPage(i);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
  }
  return doc.save();
}

export async function extractPages(file: File, keep: number[]): Promise<Uint8Array> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, keep);
  pages.forEach((p) => out.addPage(p));
  return out.save();
}

export async function deletePages(file: File, remove: number[]): Promise<Uint8Array> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const keep = doc.getPageIndices().filter((i) => !remove.includes(i));
  if (keep.length === 0) throw new Error("Cannot delete all pages");
  return extractPages(file, keep);
}

export async function rearrangePages(file: File, order: number[]): Promise<Uint8Array> {
  return extractPages(file, order);
}

export async function addPageNumbers(
  file: File,
  opts: {
    format?: string;
    position?: "bottom-center" | "bottom-right" | "top-center";
    start?: number;
  } = {},
): Promise<Uint8Array> {
  const { format = "Page {n} of {total}", position = "bottom-center", start = 1 } = opts;
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const total = doc.getPageCount();
  doc.getPages().forEach((page, idx) => {
    const text = format
      .replace("{n}", String(start + idx))
      .replace("{total}", String(total));
    const size = 10;
    const width = font.widthOfTextAtSize(text, size);
    const { width: pw, height: ph } = page.getSize();
    let x = (pw - width) / 2;
    let y = 24;
    if (position === "bottom-right") {
      x = pw - width - 24;
      y = 24;
    } else if (position === "top-center") {
      x = (pw - width) / 2;
      y = ph - 28;
    }
    page.drawText(text, { x, y, size, font, color: rgb(0.25, 0.25, 0.25) });
  });
  return doc.save();
}

export async function addWatermark(
  file: File,
  text: string,
  opts: { opacity?: number; fontSize?: number; angle?: number } = {},
): Promise<Uint8Array> {
  const { opacity = 0.25, fontSize = 48, angle = 45 } = opts;
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(text, fontSize);
    page.drawText(text, {
      x: (width - tw) / 2,
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.6, 0.6, 0.6),
      opacity,
      rotate: degrees(angle),
    });
  }
  return doc.save();
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const file of files) {
    const bytes = await fileToBytes(file);
    const isPng = file.type === "image/png" || file.name.toLowerCase().endsWith(".png");
    const image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const page = doc.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }
  return doc.save();
}

export async function pdfToJpgZip(file: File): Promise<Blob> {
  const bytes = await fileToBytes(file);
  const pdf = await loadPdf(bytes);
  const zip = new JSZip();
  for (let i = 1; i <= pdf.numPages; i++) {
    const blob = await renderPageToJpeg(pdf, i);
    zip.file(`page-${i}.jpg`, blob);
  }
  return zip.generateAsync({ type: "blob" });
}

export async function addTextAndImage(
  file: File,
  opts: {
    text?: string;
    textX?: number;
    textY?: number;
    fontSize?: number;
    imageFile?: File | null;
    imageX?: number;
    imageY?: number;
    imageWidth?: number;
    pageIndex?: number;
  },
): Promise<Uint8Array> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageIndex = opts.pageIndex ?? 0;
  const page = doc.getPage(pageIndex);
  if (opts.text) {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText(opts.text, {
      x: opts.textX ?? 50,
      y: opts.textY ?? 50,
      size: opts.fontSize ?? 14,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  }
  if (opts.imageFile) {
    const imgBytes = await fileToBytes(opts.imageFile);
    const isPng =
      opts.imageFile.type === "image/png" ||
      opts.imageFile.name.toLowerCase().endsWith(".png");
    const image = isPng ? await doc.embedPng(imgBytes) : await doc.embedJpg(imgBytes);
    const width = opts.imageWidth ?? Math.min(200, image.width);
    const height = (image.height / image.width) * width;
    page.drawImage(image, {
      x: opts.imageX ?? 50,
      y: opts.imageY ?? 100,
      width,
      height,
    });
  }
  return doc.save();
}

function drawFieldLabel(page: PDFPage, font: PDFFont, label: string, x: number, y: number) {
  page.drawText(label, { x, y: y + 18, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
}

export async function createFormFields(
  file: File,
  fields: { name: string; type: "text" | "checkbox"; x: number; y: number; width?: number; height?: number; pageIndex?: number }[],
): Promise<Uint8Array> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const field of fields) {
    const page = doc.getPage(field.pageIndex ?? 0);
    drawFieldLabel(page, font, field.name, field.x, field.y);
    if (field.type === "text") {
      const tf = form.createTextField(field.name);
      tf.addToPage(page, {
        x: field.x,
        y: field.y,
        width: field.width ?? 200,
        height: field.height ?? 24,
      });
    } else {
      const cb = form.createCheckBox(field.name);
      cb.addToPage(page, {
        x: field.x,
        y: field.y,
        width: field.width ?? 16,
        height: field.height ?? 16,
      });
    }
  }
  return doc.save();
}

export async function comparePdfText(fileA: File, fileB: File): Promise<{ a: string; b: string }> {
  const [bytesA, bytesB] = await Promise.all([fileToBytes(fileA), fileToBytes(fileB)]);
  const [pdfA, pdfB] = await Promise.all([loadPdf(bytesA), loadPdf(bytesB)]);
  const [a, b] = await Promise.all([extractText(pdfA), extractText(pdfB)]);
  return { a, b };
}

export async function zipPdfParts(
  parts: { name: string; bytes: Uint8Array }[],
): Promise<Blob> {
  const zip = new JSZip();
  for (const part of parts) {
    zip.file(part.name, part.bytes);
  }
  return zip.generateAsync({ type: "blob" });
}

export async function getPageCount(file: File): Promise<number> {
  const bytes = await fileToBytes(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}
