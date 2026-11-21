#!/usr/bin/env node
/**
 * PDF Master end-to-end test harness.
 * Generates fixtures if missing, runs client (pdf-lib/jszip/pdfjs) + server API tests,
 * writes test-output/e2e-report.json and e2e-report.md.
 */
import { createRequire } from "module";
import { createCanvas } from "../apps/web/node_modules/@napi-rs/canvas/index.js";
import * as pdfjsLib from "../apps/web/node_modules/pdfjs-dist/legacy/build/pdf.mjs";
import { spawnSync } from "child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const { PDFDocument, StandardFonts, rgb, degrees } = require("../apps/web/node_modules/pdf-lib");
const JSZip = require("../apps/web/node_modules/jszip");

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const FIXTURES = join(ROOT, "test-fixtures");
const OUT = join(ROOT, "test-output");
const API = process.env.PDF_MASTER_API || "http://localhost:8000";
const CONVERT_TIMEOUT_MS = 3 * 60 * 1000;

mkdirSync(FIXTURES, { recursive: true });
mkdirSync(OUT, { recursive: true });

/** @type {Array<{name:string,kind:'client'|'server',status:'pass'|'fail'|'skip',duration_ms:number,error?:string,output?:string}>} */
const results = [];

function fileFromPath(path, type) {
  const buf = readFileSync(path);
  return new File([buf], path.split(/[/\\]/).pop(), { type });
}

function bytesToFile(bytes, name, type) {
  return new File([bytes], name, { type });
}

async function ensureFixtures() {
  const sampleA = join(FIXTURES, "sample-a.pdf");
  const sampleB = join(FIXTURES, "sample-b.pdf");
  const sampleJpg = join(FIXTURES, "sample.jpg");
  const sampleDocx = join(FIXTURES, "sample.docx");
  const sampleP12 = join(FIXTURES, "sample.p12");

  if (!existsSync(sampleA) || !existsSync(sampleB)) {
    for (const [path, label, pages] of [
      [sampleA, "Sample A", 3],
      [sampleB, "Sample B", 2],
    ]) {
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      for (let i = 1; i <= pages; i++) {
        const page = doc.addPage([612, 792]);
        page.drawText(`${label} — Page ${i}`, {
          x: 72,
          y: 720,
          size: 24,
          font,
          color: rgb(0.1, 0.1, 0.4),
        });
        page.drawText(`This is multi-page fixture text for ${label}.`, {
          x: 72,
          y: 680,
          size: 12,
          font,
          color: rgb(0.2, 0.2, 0.2),
        });
        page.drawText(`Unique marker: ${label.toLowerCase().replace(/\s/g, "-")}-p${i}`, {
          x: 72,
          y: 650,
          size: 10,
          font,
        });
      }
      writeFileSync(path, await doc.save());
    }
    console.log("Created sample-a.pdf, sample-b.pdf");
  }

  if (!existsSync(sampleJpg)) {
    // Minimal valid 1x1 red JPEG
    const jpeg = Buffer.from(
      "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGcP//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//Z",
      "base64",
    );
    // Prefer embedding a slightly larger jpeg via pdf-lib roundtrip isn't needed;
    // write a proper small JPEG by encoding a canvas if available.
    try {
      const canvas = createCanvas(64, 48);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#e74c3c";
      ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = "#fff";
      ctx.font = "12px sans-serif";
      ctx.fillText("JPG", 18, 28);
      writeFileSync(sampleJpg, canvas.toBuffer("image/jpeg"));
    } catch {
      writeFileSync(sampleJpg, jpeg);
    }
    console.log("Created sample.jpg");
  }

  if (!existsSync(sampleDocx)) {
    const zip = new JSZip();
    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
    );
    zip.folder("_rels").file(
      ".rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    );
    zip.folder("word").file(
      "document.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>PDF Master sample DOCX for e2e conversion.</w:t></w:r></w:p>
  </w:body>
</w:document>`,
    );
    const buf = await zip.generateAsync({ type: "nodebuffer" });
    writeFileSync(sampleDocx, buf);
    console.log("Created sample.docx");
  }

  if (!existsSync(sampleP12)) {
    const py = join(ROOT, "apps", "api", ".venv", "Scripts", "python.exe");
    const script = `
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.serialization import pkcs12, BestAvailableEncryption
from cryptography import x509
from cryptography.x509.oid import NameOID
import datetime
key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "PDF Master E2E Test")])
now = datetime.datetime.now(datetime.timezone.utc)
cert = (
    x509.CertificateBuilder()
    .subject_name(name)
    .issuer_name(name)
    .public_key(key.public_key())
    .serial_number(x509.random_serial_number())
    .not_valid_before(now - datetime.timedelta(minutes=1))
    .not_valid_after(now + datetime.timedelta(days=365))
    .sign(key, hashes.SHA256())
)
p12 = pkcs12.serialize_key_and_certificates(
    name=b"pdf-master-e2e",
    key=key,
    cert=cert,
    cas=None,
    encryption_algorithm=BestAvailableEncryption(b"testpass"),
)
open(r"${sampleP12.replace(/\\/g, "\\\\")}", "wb").write(p12)
print("ok")
`;
    const r = spawnSync(py, ["-c", script], { encoding: "utf8" });
    if (r.status !== 0) {
      throw new Error(`Failed to create sample.p12: ${r.stderr || r.stdout}`);
    }
    console.log("Created sample.p12");
  }

  return { sampleA, sampleB, sampleJpg, sampleDocx, sampleP12 };
}

async function runTest(name, kind, fn) {
  const started = Date.now();
  try {
    const output = await fn();
    const entry = {
      name,
      kind,
      status: "pass",
      duration_ms: Date.now() - started,
    };
    if (output) entry.output = output;
    results.push(entry);
    console.log(`PASS  [${kind}] ${name} (${entry.duration_ms}ms)`);
  } catch (err) {
    const entry = {
      name,
      kind,
      status: "fail",
      duration_ms: Date.now() - started,
      error: err?.message || String(err),
    };
    results.push(entry);
    console.log(`FAIL  [${kind}] ${name}: ${entry.error}`);
  }
}

async function loadPdfjs(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  // Node: disable worker
  const task = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
  });
  return task.promise;
}

async function extractText(pdf) {
  const parts = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    parts.push(
      content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
    );
  }
  return parts.join("\n");
}

async function renderPageToJpeg(pdf, pageNumber, scale = 2) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas.toBuffer("image/jpeg", 85);
}

async function fetchApi(path, formData, { timeoutMs = CONVERT_TIMEOUT_MS } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      body: formData,
      signal: ctrl.signal,
    });
    const ct = res.headers.get("content-type") || "";
    if (!res.ok) {
      let body = "";
      try {
        body = await res.text();
      } catch {
        body = "";
      }
      throw new Error(`HTTP ${res.status}: ${body.slice(0, 800)}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { buf, contentType: ct, status: res.status };
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error(`Timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function saveOut(name, buf) {
  const path = join(OUT, name);
  writeFileSync(path, buf);
  return path;
}

async function runClientTests(fx) {
  const pdfA = fileFromPath(fx.sampleA, "application/pdf");
  const pdfB = fileFromPath(fx.sampleB, "application/pdf");
  const jpg = fileFromPath(fx.sampleJpg, "image/jpeg");

  await runTest("merge", "client", async () => {
    const out = await PDFDocument.create();
    for (const file of [pdfA, pdfB]) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await out.copyPages(doc, doc.getPageIndices());
      pages.forEach((p) => out.addPage(p));
    }
    const bytes = await out.save();
    if ((await PDFDocument.load(bytes)).getPageCount() !== 5) {
      throw new Error(`Expected 5 pages, got ${(await PDFDocument.load(bytes)).getPageCount()}`);
    }
    return saveOut("client-merge.pdf", bytes);
  });

  await runTest("split", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const parts = [];
    for (let i = 0; i < doc.getPageCount(); i++) {
      const single = await PDFDocument.create();
      const [page] = await single.copyPages(doc, [i]);
      single.addPage(page);
      parts.push({ name: `page-${i + 1}.pdf`, bytes: await single.save() });
    }
    if (parts.length !== 3) throw new Error(`Expected 3 parts, got ${parts.length}`);
    const zip = new JSZip();
    for (const p of parts) zip.file(p.name, p.bytes);
    const zbuf = await zip.generateAsync({ type: "nodebuffer" });
    return saveOut("client-split.zip", zbuf);
  });

  await runTest("rotate", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    for (const i of doc.getPageIndices()) {
      const page = doc.getPage(i);
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + 90) % 360));
    }
    const out = await doc.save();
    const check = await PDFDocument.load(out);
    if (check.getPage(0).getRotation().angle !== 90) {
      throw new Error(`Expected rotation 90, got ${check.getPage(0).getRotation().angle}`);
    }
    return saveOut("client-rotate.pdf", out);
  });

  await runTest("extract", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const out = await PDFDocument.create();
    const pages = await out.copyPages(doc, [0, 2]);
    pages.forEach((p) => out.addPage(p));
    const saved = await out.save();
    if ((await PDFDocument.load(saved)).getPageCount() !== 2) {
      throw new Error("Extract should keep 2 pages");
    }
    return saveOut("client-extract.pdf", saved);
  });

  await runTest("delete-pages", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const remove = [1];
    const keep = doc.getPageIndices().filter((i) => !remove.includes(i));
    const out = await PDFDocument.create();
    const pages = await out.copyPages(doc, keep);
    pages.forEach((p) => out.addPage(p));
    const saved = await out.save();
    if ((await PDFDocument.load(saved)).getPageCount() !== 2) {
      throw new Error("Delete should leave 2 pages");
    }
    return saveOut("client-delete-pages.pdf", saved);
  });

  await runTest("rearrange", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const order = [2, 0, 1];
    const out = await PDFDocument.create();
    const pages = await out.copyPages(doc, order);
    pages.forEach((p) => out.addPage(p));
    const saved = await out.save();
    if ((await PDFDocument.load(saved)).getPageCount() !== 3) {
      throw new Error("Rearrange should keep 3 pages");
    }
    return saveOut("client-rearrange.pdf", saved);
  });

  await runTest("page-numbers", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const total = doc.getPageCount();
    doc.getPages().forEach((page, idx) => {
      const text = `Page ${idx + 1} of ${total}`;
      const size = 10;
      const width = font.widthOfTextAtSize(text, size);
      const { width: pw } = page.getSize();
      page.drawText(text, {
        x: (pw - width) / 2,
        y: 24,
        size,
        font,
        color: rgb(0.25, 0.25, 0.25),
      });
    });
    return saveOut("client-page-numbers.pdf", await doc.save());
  });

  await runTest("watermark", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const text = "CONFIDENTIAL";
    const fontSize = 48;
    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      const tw = font.widthOfTextAtSize(text, fontSize);
      page.drawText(text, {
        x: (width - tw) / 2,
        y: height / 2,
        size: fontSize,
        font,
        color: rgb(0.6, 0.6, 0.6),
        opacity: 0.25,
        rotate: degrees(45),
      });
    }
    return saveOut("client-watermark.pdf", await doc.save());
  });

  await runTest("jpg-to-pdf", "client", async () => {
    const doc = await PDFDocument.create();
    const imgBytes = new Uint8Array(await jpg.arrayBuffer());
    const image = await doc.embedJpg(imgBytes);
    const page = doc.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    return saveOut("client-jpg-to-pdf.pdf", await doc.save());
  });

  await runTest("pdf-to-jpg", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const pdf = await loadPdfjs(bytes);
    const zip = new JSZip();
    for (let i = 1; i <= pdf.numPages; i++) {
      const jpeg = await renderPageToJpeg(pdf, i);
      zip.file(`page-${i}.jpg`, jpeg);
    }
    const zbuf = await zip.generateAsync({ type: "nodebuffer" });
    if (pdf.numPages < 1) throw new Error("No pages rendered");
    return saveOut("client-pdf-to-jpg.zip", zbuf);
  });

  await runTest("add-text-image", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const page = doc.getPage(0);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText("E2E overlay text", {
      x: 72,
      y: 100,
      size: 14,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    const imgBytes = new Uint8Array(await jpg.arrayBuffer());
    const image = await doc.embedJpg(imgBytes);
    const width = Math.min(120, image.width);
    const height = (image.height / image.width) * width;
    page.drawImage(image, { x: 72, y: 130, width, height });
    return saveOut("client-add-text-image.pdf", await doc.save());
  });

  await runTest("create-forms", "client", async () => {
    const bytes = new Uint8Array(await pdfA.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const form = doc.getForm();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.getPage(0);
    page.drawText("Name", { x: 72, y: 200 + 18, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
    const tf = form.createTextField("e2e_name");
    tf.addToPage(page, { x: 72, y: 200, width: 200, height: 24 });
    page.drawText("Agree", { x: 72, y: 150 + 18, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
    const cb = form.createCheckBox("e2e_agree");
    cb.addToPage(page, { x: 72, y: 150, width: 16, height: 16 });
    return saveOut("client-create-forms.pdf", await doc.save());
  });

  await runTest("compare-text", "client", async () => {
    const [bytesA, bytesB] = await Promise.all([
      pdfA.arrayBuffer().then((b) => new Uint8Array(b)),
      pdfB.arrayBuffer().then((b) => new Uint8Array(b)),
    ]);
    const [pdfDocA, pdfDocB] = await Promise.all([loadPdfjs(bytesA), loadPdfjs(bytesB)]);
    const [a, b] = await Promise.all([extractText(pdfDocA), extractText(pdfDocB)]);
    if (!a.includes("Sample A") || !b.includes("Sample B")) {
      throw new Error(`Unexpected text extract. A=${JSON.stringify(a.slice(0, 80))} B=${JSON.stringify(b.slice(0, 80))}`);
    }
    const report = { a, b, equal: a === b };
    const path = saveOut("client-compare-text.json", Buffer.from(JSON.stringify(report, null, 2)));
    return path;
  });
}

async function runServerTests(fx) {
  const pdfFile = () => fileFromPath(fx.sampleA, "application/pdf");

  await runTest("compress", "server", async () => {
    const fd = new FormData();
    fd.append("file", pdfFile());
    fd.append("quality", "ebook");
    const { buf } = await fetchApi("/api/compress", fd);
    if (buf.length < 100) throw new Error("Compressed output too small");
    return saveOut("server-compress.pdf", buf);
  });

  await runTest("repair", "server", async () => {
    const fd = new FormData();
    fd.append("file", pdfFile());
    const { buf } = await fetchApi("/api/repair", fd);
    if (buf.length < 100) throw new Error("Repaired output too small");
    return saveOut("server-repair.pdf", buf);
  });

  let protectedPath = null;
  await runTest("protect", "server", async () => {
    const fd = new FormData();
    fd.append("file", pdfFile());
    fd.append("password", "secret123");
    const { buf } = await fetchApi("/api/protect", fd);
    if (buf.length < 100) throw new Error("Protected output too small");
    protectedPath = saveOut("server-protect.pdf", buf);
    return protectedPath;
  });

  await runTest("unlock", "server", async () => {
    if (!protectedPath || !existsSync(protectedPath)) {
      throw new Error("Skipped dependency: protect failed / no protected PDF");
    }
    const fd = new FormData();
    fd.append("file", fileFromPath(protectedPath, "application/pdf"));
    fd.append("password", "secret123");
    const { buf } = await fetchApi("/api/unlock", fd);
    if (buf.length < 100) throw new Error("Unlocked output too small");
    // Sanity: should load without encryption issues via ignoreEncryption
    await PDFDocument.load(buf, { ignoreEncryption: true });
    return saveOut("server-unlock.pdf", buf);
  });

  await runTest("word-to-pdf", "server", async () => {
    const fd = new FormData();
    fd.append(
      "file",
      fileFromPath(
        fx.sampleDocx,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    const { buf } = await fetchApi("/api/convert/word-to-pdf", fd);
    if (buf.slice(0, 4).toString() !== "%PDF") {
      throw new Error(`Expected PDF magic, got ${buf.slice(0, 8).toString("hex")}`);
    }
    return saveOut("server-word-to-pdf.pdf", buf);
  });

  await runTest("pdf-to-word", "server", async () => {
    const fd = new FormData();
    fd.append("file", pdfFile());
    const { buf } = await fetchApi("/api/convert/pdf-to-word", fd);
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
      throw new Error("Expected DOCX (ZIP) magic PK");
    }
    return saveOut("server-pdf-to-word.docx", buf);
  });

  await runTest("pdf-to-excel", "server", async () => {
    const fd = new FormData();
    fd.append("file", pdfFile());
    const { buf } = await fetchApi("/api/convert/pdf-to-excel", fd);
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
      throw new Error("Expected XLSX (ZIP) magic PK");
    }
    return saveOut("server-pdf-to-excel.xlsx", buf);
  });
}

function writeReports() {
  const summary = {
    generated_at: new Date().toISOString(),
    api: API,
    totals: {
      pass: results.filter((r) => r.status === "pass").length,
      fail: results.filter((r) => r.status === "fail").length,
      skip: results.filter((r) => r.status === "skip").length,
      total: results.length,
    },
    results,
  };
  const jsonPath = join(OUT, "e2e-report.json");
  writeFileSync(jsonPath, JSON.stringify(summary, null, 2));

  const lines = [
    "# PDF Master E2E Report",
    "",
    `Generated: ${summary.generated_at}`,
    `API: ${API}`,
    "",
    `**Totals:** ${summary.totals.pass} pass / ${summary.totals.fail} fail / ${summary.totals.skip} skip (of ${summary.totals.total})`,
    "",
    "| Feature | Kind | Status | Duration (ms) | Notes |",
    "|---------|------|--------|---------------|-------|",
  ];
  for (const r of results) {
    const notes = r.error
      ? r.error.replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 200)
      : r.output
        ? r.output.replace(ROOT, ".").replace(/\\/g, "/")
        : "";
    lines.push(
      `| ${r.name} | ${r.kind} | **${r.status.toUpperCase()}** | ${r.duration_ms} | ${notes} |`,
    );
  }
  lines.push("");
  const mdPath = join(OUT, "e2e-report.md");
  writeFileSync(mdPath, lines.join("\n"));
  return { jsonPath, mdPath, summary };
}

async function main() {
  console.log("PDF Master E2E — ensuring fixtures…");
  const fx = await ensureFixtures();

  // Quick API ping
  try {
    const health = await fetch(`${API}/api/health`);
    const body = await health.json();
    console.log("API health:", JSON.stringify(body));
  } catch (err) {
    console.warn("API health check failed:", err.message);
  }

  console.log("\n=== CLIENT TESTS ===");
  await runClientTests(fx);

  console.log("\n=== SERVER TESTS ===");
  await runServerTests(fx);

  const { jsonPath, mdPath, summary } = writeReports();
  console.log("\nReports written:");
  console.log(" ", jsonPath);
  console.log(" ", mdPath);
  console.log(
    `Done: ${summary.totals.pass} pass / ${summary.totals.fail} fail / ${summary.totals.skip} skip`,
  );
  process.exit(summary.totals.fail > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(2);
});
