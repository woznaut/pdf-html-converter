import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { getJob, setStage, updateJob } from "@/lib/job-store";
import { readFileBytes } from "@/lib/storage";
import { auditDocument } from "@/lib/audit";
import { putFile } from "@/lib/storage";
import type { DocumentElement } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

// pdf.js requires browser geometry globals not present in Node.js.
// Text extraction and operator list reading only need the constructor
// and property access, not full matrix math.
if (typeof globalThis.DOMMatrix === "undefined") {
  class DOMMatrixStub {
    a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
    m11 = 1; m12 = 0; m13 = 0; m14 = 0;
    m21 = 0; m22 = 1; m23 = 0; m24 = 0;
    m31 = 0; m32 = 0; m33 = 1; m34 = 0;
    m41 = 0; m42 = 0; m43 = 0; m44 = 1;
    is2D = true; isIdentity = true;
    constructor(init?: number[] | string) {
      if (Array.isArray(init) && init.length >= 6) {
        this.a = init[0]; this.b = init[1];
        this.c = init[2]; this.d = init[3];
        this.e = init[4]; this.f = init[5];
      }
    }
    translate() { return this; }
    scale() { return this; }
    rotate() { return this; }
    multiply() { return this; }
    inverse() { return this; }
    transformPoint(p: { x: number; y: number }) { return { x: p.x, y: p.y, z: 0, w: 1 }; }
    toFloat32Array() { return new Float32Array(6); }
    toFloat64Array() { return new Float64Array(6); }
  }
  Object.defineProperty(globalThis, "DOMMatrix", {
    value: DOMMatrixStub,
    writable: true,
    configurable: true,
  });
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface TextItem {
  str: string;
  transform: number[];   // [scaleX, skewX, skewY, scaleY, x, y]
  fontName: string;
  width: number;
  height: number;
}

interface RawBlock {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  fontName: string;
  headingLevel: number | null;
  confidence: number;
}

interface PdfPage {
  getViewport(options: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: TextItem[] }>;
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
  objs: {
    get(name: unknown): { width?: number; height?: number; data?: Uint8Array } | undefined;
  };
}

interface PdfDocument {
  numPages: number;
  getPage(page: number): Promise<PdfPage>;
  getMetadata(): Promise<{ info?: Record<string, unknown> }>;
}

interface PdfJsModule {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(options: unknown): { promise: Promise<PdfDocument> };
  OPS: Record<string, number>;
}

// ─── Heading inference ────────────────────────────────────────────────────────

function inferHeadingLevel(
  fontSize: number,
  fontName: string,
  allSizes: number[]
): { level: number | null; confidence: number } {
  if (!allSizes.length) return { level: null, confidence: 0 };

  const sorted = [...allSizes].sort((a, b) => a - b);
  const bodySize = sorted[Math.floor(sorted.length / 2)]; // median ≈ body text
  const maxSize = sorted[sorted.length - 1];
  const isBold =
    /bold|black|heavy/i.test(fontName) || fontSize > bodySize * 1.15;

  if (fontSize <= bodySize * 1.05) return { level: null, confidence: 1 };
  if (maxSize <= bodySize) return { level: null, confidence: 0.5 };

  const ratio = (fontSize - bodySize) / (maxSize - bodySize);

  if (ratio >= 0.8) return { level: 1, confidence: isBold ? 0.92 : 0.72 };
  if (ratio >= 0.6) return { level: 2, confidence: 0.85 };
  if (ratio >= 0.4) return { level: 3, confidence: 0.80 };
  if (ratio >= 0.25) return { level: 4, confidence: 0.75 };
  if (ratio >= 0.1) return { level: 5, confidence: 0.70 };
  return { level: 6, confidence: 0.65 };
}

// ─── Column-aware reading order ───────────────────────────────────────────────

function sortByReadingOrder(blocks: RawBlock[], pageWidth: number): RawBlock[] {
  const centre = pageWidth / 2;
  const midpoints = blocks.map((b) => b.x + b.w / 2);

  const left = blocks.filter((_, i) => midpoints[i] < centre - pageWidth * 0.05);
  const right = blocks.filter((_, i) => midpoints[i] >= centre - pageWidth * 0.05);

  // If roughly balanced (within 60%), treat as two columns
  if (
    left.length > 0 &&
    right.length > 0 &&
    Math.abs(left.length - right.length) / Math.max(left.length, right.length) < 0.6
  ) {
    return [
      ...left.sort((a, b) => a.y - b.y),
      ...right.sort((a, b) => a.y - b.y),
    ];
  }

  return blocks.sort((a, b) => a.y - b.y || a.x - b.x);
}

// ─── Main parser ──────────────────────────────────────────────────────────────

async function parsePDF(
  pdfBytes: ArrayBuffer,
  jobId: string
): Promise<{ elements: DocumentElement[]; title: string; language: string; pages: number }> {
  // Dynamic import avoids issues with pdfjs worker in serverless environments
  // Import the worker module first — it registers globalThis.pdfjsWorker,
  // which pdf.js checks before trying to resolve a worker file path
  await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const pdfjsLib = (await import(
    "pdfjs-dist/legacy/build/pdf.mjs"
  )) as unknown as PdfJsModule;
  pdfjsLib.GlobalWorkerOptions.workerSrc = "";

  const pdf = await pdfjsLib.getDocument({ data: pdfBytes }).promise;

  const metadata = await pdf
    .getMetadata()
    .catch((): { info?: Record<string, unknown> } => ({ info: {} }));
  const info = metadata.info ?? {};
  const title = typeof info.Title === "string" ? info.Title : "Untitled Document";
  const language = typeof info.Language === "string" ? info.Language : "en";
  const totalPages: number = pdf.numPages;

  const allElements: DocumentElement[] = [];
  const allFontSizes: number[] = [];
  let elementCounter = 0;
  let readingOrderCounter = 0;

  const nextId = () => {
    elementCounter++;
    return `el_${String(elementCounter).padStart(4, "0")}`;
  };

  // First pass — collect all font sizes for heading inference
  for (let p = 1; p <= totalPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    for (const item of textContent.items as TextItem[]) {
      const fontSize = Math.abs(item.transform[3]);
      if (fontSize > 0) allFontSizes.push(fontSize);
    }
  }

  // Second pass — extract elements per page
  for (let p = 1; p <= totalPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const pageWidth = viewport.width;

    // ── Images ──────────────────────────────────────────────────────────────
    const ops = await page.getOperatorList();
    const OPS = pdfjsLib.OPS;
    const imageOps = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject]);

    for (let i = 0; i < ops.fnArray.length; i++) {
      if (imageOps.has(ops.fnArray[i])) {
        readingOrderCounter++;
        elementCounter++;
        const assetRef = `images/${jobId}/img_${String(elementCounter).padStart(4, "0")}.png`;

        // Extract the actual image data from the page object cache
        let imageUrl: string | undefined;
        try {
          const imgName = ops.argsArray[i][0];
          const imgObj = page.objs.get(imgName);
          if (imgObj && imgObj.width && imgObj.height && imgObj.data) {
            const sharp = (await import("sharp")).default;
            const channels = imgObj.data.length / (imgObj.width * imgObj.height);
            const png = await sharp(imgObj.data, {
              raw: {
                width: imgObj.width,
                height: imgObj.height,
                channels: channels >= 4 ? 4 : 3,
              },
            })
              .png()
              .toBuffer();
            const stored = await putFile(assetRef, png, "image/png");
            imageUrl = stored.url;
          }
        } catch (imgErr) {
          console.error(`Image extraction failed for el_${elementCounter}:`, imgErr);
        }

        allElements.push({
          id: `el_${String(elementCounter).padStart(4, "0")}`,
          type: "image",
          asset_ref: assetRef,
          image_url: imageUrl,
          alt_text: "",
          alt_text_source: "missing",
          is_decorative: null,
          reading_order: readingOrderCounter,
          page: p,
        });
      }
    }

    // ── Text blocks ──────────────────────────────────────────────────────────
    const textContent = await page.getTextContent();
    const lines: Map<number, { items: TextItem[]; y: number }> = new Map();

    for (const item of textContent.items as TextItem[]) {
      if (!item.str.trim()) continue;
      const y = Math.round(item.transform[5]);
      if (!lines.has(y)) lines.set(y, { items: [], y });
      lines.get(y)!.items.push(item);
    }

    // Convert lines to raw blocks, merging adjacent same-font lines into paragraphs
    const rawBlocks: RawBlock[] = [];

    for (const { items, y } of Array.from(lines.values()).sort((a, b) => b.y - a.y)) {
      const text = items.map((i) => i.str).join(" ").trim();
      if (!text) continue;

      const fontSize = Math.abs(items[0].transform[3]);
      const fontName = items[0].fontName;
      const x = items[0].transform[4];
      const w = items.reduce((sum, i) => sum + i.width, 0);
      const { level, confidence } = inferHeadingLevel(fontSize, fontName, allFontSizes);

      // Merge into previous paragraph if same column, not a heading
      const last = rawBlocks[rawBlocks.length - 1];
      if (
        last &&
        !level &&
        !last.headingLevel &&
        Math.abs(last.x - x) < pageWidth * 0.1
      ) {
        last.text += " " + text;
        continue;
      }

      rawBlocks.push({
        text,
        x,
        y: viewport.height - y, // flip y-axis (PDF origin is bottom-left)
        w,
        h: fontSize,
        fontSize,
        fontName,
        headingLevel: level,
        confidence,
      });
    }

    // Sort by column-aware reading order
    const ordered = sortByReadingOrder(rawBlocks, pageWidth);

    for (const block of ordered) {
      readingOrderCounter++;
      if (block.headingLevel !== null) {
        allElements.push({
          id: nextId(),
          type: "heading",
          level: block.headingLevel,
          level_confidence: block.confidence,
          text: block.text,
          reading_order: readingOrderCounter,
          page: p,
          bbox: { x: block.x, y: block.y, w: block.w, h: block.h },
        });
      } else {
        allElements.push({
          id: nextId(),
          type: "paragraph",
          text: block.text,
          reading_order: readingOrderCounter,
          page: p,
          bbox: { x: block.x, y: block.y, w: block.w, h: block.h },
        });
      }
    }
  }

  return { elements: allElements, title, language, pages: totalPages };
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const job = await getJob(jobId);
    if (!job?.document) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    const { options } = await req.json().catch(() => ({ options: {} }));

    await setStage(jobId, "parsing", 10, "Fetching PDF from storage…");

    // Read PDF bytes from storage (local filesystem or blob URL)
    let pdfBytes: ArrayBuffer;
    const blobKeyMatch = job.document.source_blob_url.match(/\/api\/files\/(.+)$/);
    if (blobKeyMatch) {
      // Local mode — read from filesystem
      const localData = await readFileBytes(blobKeyMatch[1]);
      if (!localData) throw new Error("Failed to read PDF from local storage");
      pdfBytes = localData.buffer.slice(localData.byteOffset, localData.byteOffset + localData.byteLength) as ArrayBuffer;
    } else {
      const pdfRes = await fetch(job.document.source_blob_url);
      if (!pdfRes.ok) throw new Error("Failed to fetch PDF from storage");
      pdfBytes = await pdfRes.arrayBuffer();
    }

    await setStage(
      jobId,
      "classifying",
      25,
      `PDF downloaded (${Math.round(pdfBytes.byteLength / 1024)} KB) — extracting elements…`
    );

    const { elements, title, language, pages } = await parsePDF(pdfBytes, jobId);

    await setStage(
      jobId,
      "ordering",
      50,
      `Extracted ${elements.length} elements across ${pages} pages`
    );

    await updateJob(jobId, {
      document: {
        ...job.document,
        title,
        language,
        pages,
        elements,
      },
    });

    await setStage(jobId, "enriching", 52, "Reading order resolved — proceeding to enrichment");

    // Kick off enrichment (fire-and-forget)
    if (options?.aiAltText !== false) {
      const baseUrl = process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : new URL(req.url).origin;

      after(async () => {
        try {
          const enrichRes = await fetch(`${baseUrl}/api/enrich/${jobId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ options }),
          });
          if (!enrichRes.ok) {
            console.error(`Enrich trigger failed for ${jobId}:`, enrichRes.status);
          }
        } catch (err) {
          console.error(`Enrich trigger failed for ${jobId}:`, err);
        }
      });
    } else {
      // Skip enrichment — run audit inline, then go to review
      await setStage(jobId, "auditing", 82, "Running WCAG 2.1 AA audit…");
      const issues = auditDocument(elements);
      await updateJob(jobId, { issues });
      await setStage(
        jobId,
        "review",
        85,
        `Audit complete: ${issues.filter((i) => i.severity === "error").length} errors, ${issues.filter((i) => i.severity === "warning").length} warnings — ready for review`
      );
    }

    return NextResponse.json({ ok: true, elements: elements.length });
  } catch (err) {
    console.error("Parse error:", err);
    await setStage(
      jobId,
      "error",
      0,
      `Parse failed: ${err instanceof Error ? err.message : String(err)}`
    ).catch(() => {});
    return NextResponse.json({ error: "Parse failed." }, { status: 500 });
  }
}
