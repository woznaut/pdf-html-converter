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
  hasEOL?: boolean;
}

interface MarkedContentItem {
  type: "beginMarkedContent" | "beginMarkedContentProps" | "endMarkedContent";
  id?: string | null;
  tag?: string;
}

interface RawBlock {
  text?: string;
  list?: { ordered: boolean; items: string[] };
  x: number;
  right: number;
  top: number;
  bottom: number;
  height: number;
  fontSize: number;
  fontName: string;
  headingLevel: number | null;
  confidence: number;
}

interface RawLine {
  text: string;
  x: number;
  right: number;
  y: number;
  height: number;
  fontSize: number;
  fontName: string;
  bold: boolean;
  tagged: boolean;
  headingLevel: number | null;
  headingConfidence: number;
}

interface ImageSource {
  width?: number;
  height?: number;
  data?: Uint8Array;
  bitmap?: {
    width?: number;
    height?: number;
    data?: Uint8Array;
  };
}

interface ImageEvent {
  assetRef: string;
  x: number;
  right: number;
  y: number;
}

interface PageContent {
  page: number;
  width: number;
  height: number;
  lines: RawLine[];
  imageEvents: ImageEvent[];
}

interface PdfPage {
  getViewport(options: { scale: number }): { width: number; height: number };
  getTextContent(options?: { includeMarkedContent?: boolean }): Promise<{
    items: Array<TextItem | MarkedContentItem>;
  }>;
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

// ─── Text reconstruction ─────────────────────────────────────────────────────

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function normalizedItems(items: TextItem[]): { text: string; right: number } {
  const ordered = [...items].sort(
    (a, b) => a.transform[5] - b.transform[5] || a.transform[4] - b.transform[4]
  );
  let text = "";
  let right = 0;

  for (const item of ordered) {
    if (!item.str) continue;
    const itemStart = item.transform[4];
    const itemEnd = itemStart + item.width;
    const startsWithSpace = /^\s/.test(item.str);

    if (text && !/\s$/.test(text) && !startsWithSpace) {
      const fontSize = Math.abs(item.transform[3]) || item.height || 10;
      const gap = itemStart - right;
      const nextCharacter = item.str.trimStart().charAt(0);
      const needsSeparator =
        gap > Math.max(1, fontSize * 0.12) &&
        !/^[.,;:!?)\]}]/.test(nextCharacter);

      const previous = ordered[ordered.indexOf(item) - 1];
      const isNewLine =
        previous &&
        Math.abs(previous.transform[5] - item.transform[5]) >
          (Math.abs(previous.transform[3]) || 10) * 0.35;

      if (needsSeparator || isNewLine) text += gap > fontSize * 0.28 ? "  " : " ";
    }

    if (!text) right = itemStart;
    text += item.str;
    right = Math.max(right, itemEnd);
  }

  return {
    text: text
      .replace(/[^\S\r\n]{2,}/g, "\u0000")
      .replace(/[^\S\r\n]+/g, " ")
      .replace(/\u0000/g, "  ")
      .trim(),
    right,
  };
}

function normalizeLetterSpacedText(text: string): string {
  return text
    .split(/\s{2,}/)
    .map((segment) => {
      const tokens = segment.split(/\s+/).filter(Boolean);
      const letterTokens = tokens.filter((token) => /^[A-Za-z0-9]$/.test(token));
      if (letterTokens.length < 3 || letterTokens.length / tokens.length < 0.5) {
        return tokens.join(" ");
      }

      const words: string[] = [];
      let letters: string[] = [];

      for (const token of tokens) {
        if (/^[A-Za-z0-9]$/.test(token)) {
          letters.push(token);
        } else {
          if (letters.length) {
            words.push(letters.join(""));
            letters = [];
          }
          words.push(token);
        }
      }

      if (letters.length) words.push(letters.join(""));
      return words.join(" ");
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function createRawLine(group: TextItem[], tagged = false): RawLine {
  const primary = group.reduce((longest, item) =>
    item.str.trim().length > longest.str.trim().length ? item : longest
  );
  const { text: rawText, right } = normalizedItems(group);
  const text = normalizeLetterSpacedText(rawText);
  const fontSize = Math.abs(primary.transform[3]) || primary.height || 10;
  const baselines = group.map((item) => item.transform[5]);
  const baselineSpan = tagged ? Math.max(...baselines) - Math.min(...baselines) : 0;

  return {
    text,
    x: Math.min(...group.map((item) => item.transform[4])),
    right,
    y: Math.max(...baselines),
    height: Math.max(fontSize, baselineSpan + fontSize),
    fontSize,
    fontName: primary.fontName,
    bold: /bold|black|heavy/i.test(primary.fontName),
    tagged,
    headingLevel: null,
    headingConfidence: 0,
  };
}

function groupTaggedParagraphs(
  items: Array<TextItem | MarkedContentItem>
): RawLine[] {
  const groups: TextItem[][] = [];
  let current: TextItem[] | null = null;
  let depth = 0;
  let paragraphDepth = 0;

  for (const item of items) {
    if ("type" in item) {
      if (item.type === "beginMarkedContentProps") {
        depth++;

        if (item.tag === "P" && !current) {
          current = [];
          paragraphDepth = depth;
        }
      } else if (item.type === "endMarkedContent") {
        if (current && depth === paragraphDepth) {
          groups.push(current);
          current = null;
        }

        depth--;
      }
    } else if (current && item.str) {
      current.push(item);
    }
  }

  if (current) groups.push(current);

  return groups
    .filter((group) => group.some((item) => item.str.trim()))
    .map((group) => createRawLine(group, true));
}

function extractTextLines(items: TextItem[]): RawLine[] {
  const orderedItems = [...items]
    .filter((item) => item.str.trim())
    .sort(
      (a, b) =>
        b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]
    );
  const groups: TextItem[][] = [];
  const baselines: number[] = [];

  for (const item of orderedItems) {
    const y = item.transform[5];
    const fontSize = Math.abs(item.transform[3]) || item.height || 10;
    const tolerance = Math.max(2, fontSize * 0.35);
    const groupIndex = baselines.findIndex(
      (baseline) => Math.abs(baseline - y) <= tolerance
    );

    if (groupIndex === -1) {
      groups.push([item]);
      baselines.push(y);
    } else {
      groups[groupIndex].push(item);
    }
  }

  return groups.map((group) => createRawLine(group, false));
}

function inferHeadingLevels(lines: RawLine[]): void {
  if (!lines.length) return;

  const bodySize = median(lines.map((line) => line.fontSize));
  if (bodySize <= 0) return;

  const candidates = lines.filter(
    (line) =>
      line.fontSize > bodySize * 1.08 ||
      (line.bold &&
        line.fontSize > bodySize * 1.02 &&
        line.text.length <= 120)
  );
  if (!candidates.length) return;

  const sizes = [...new Set(candidates.map((line) => Number(line.fontSize.toFixed(2))))].sort(
    (a, b) => b - a
  );
  const clusters: number[][] = [];

  for (const size of sizes) {
    const cluster = clusters[clusters.length - 1];
    const reference = cluster?.[0] ?? size;
    if (cluster && Math.abs(size - reference) <= Math.max(0.5, reference * 0.03)) {
      cluster.push(size);
    } else {
      clusters.push([size]);
    }
  }

  let seenLargestHeading = false;

  for (const line of lines) {
    const clusterIndex = clusters.findIndex((cluster) =>
      cluster.some((size) => Math.abs(size - line.fontSize) <= Math.max(0.5, size * 0.03))
    );
    if (clusterIndex === -1) continue;

    if (clusterIndex === 0) {
      if (!seenLargestHeading) {
        line.headingLevel = 1;
        seenLargestHeading = true;
      } else {
        line.headingLevel = 2;
      }
    } else {
      line.headingLevel = Math.min(6, clusterIndex + 1);
    }
    line.headingConfidence = clusterIndex === 0 ? 0.86 : 0.78;
  }
}

function appendLine(previous: string, next: string): string {
  if (!previous) return next;
  if (/^[.,;:!?)\]}]/.test(next)) return previous + next;
  if (/[A-Za-z]-$/.test(previous)) return `${previous.slice(0, -1)}${next}`;
  return `${previous} ${next}`;
}

function listMarker(text: string): { ordered: boolean; content: string } | null {
  const bullet = text.match(/^\s*(?:[•●◦‣▪·*]|[-–—])\s+/);
  if (bullet) {
    return { ordered: false, content: text.slice(bullet[0].length).trim() };
  }

  const numbered = text.match(
    /^\s*(?:\d{1,3}|[a-z]|[ivxlcdm]{1,5})[.)]\s+/i
  );
  if (numbered) {
    return { ordered: true, content: text.slice(numbered[0].length).trim() };
  }

  return null;
}

function canMergeParagraph(
  block: RawBlock,
  line: RawLine
): boolean {
  if (!block.text || block.headingLevel !== null || block.list) return false;

  const verticalGap = Math.abs(block.bottom - line.y);
  const horizontalOverlap =
    line.right > block.x && block.right > line.x;
  const adjacentStart =
    Math.abs(line.x - block.right) <= Math.max(12, block.fontSize * 1.8);

  return (
    (horizontalOverlap || adjacentStart) &&
    verticalGap <= Math.max(block.fontSize, line.fontSize) * 2.2
  );
}

function buildTextBlocks(lines: RawLine[]): RawBlock[] {
  const blocks: RawBlock[] = [];

  for (const line of [...lines].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const top = line.y - line.fontSize;
    const base = {
      x: line.x,
      right: line.right,
      top,
      bottom: line.y,
      height: line.fontSize,
      fontSize: line.fontSize,
      fontName: line.fontName,
      headingLevel: line.headingLevel,
      confidence: line.headingConfidence,
    };

    if (line.headingLevel !== null) {
      blocks.push({ ...base, text: line.text });
      continue;
    }

    const marker = listMarker(line.text);
    if (marker) {
      const previous = blocks[blocks.length - 1];
      const verticalGap = previous ? Math.abs(previous.bottom - line.y) : Infinity;
      const sameList =
        previous?.list &&
        previous.list.ordered === marker.ordered &&
        verticalGap <= line.fontSize * 2.2 &&
        line.x >= previous.x - 8;

      if (sameList && previous.list) {
        previous.list.items.push(marker.content);
        previous.bottom = line.y;
        previous.right = Math.max(previous.right, line.right);
      } else {
        blocks.push({
          ...base,
          list: { ordered: marker.ordered, items: [marker.content] },
        });
      }
      continue;
    }

    const previous = blocks[blocks.length - 1];
    if (previous && canMergeParagraph(previous, line)) {
      previous.text = appendLine(previous.text ?? "", line.text);
      previous.right = Math.max(previous.right, line.right);
      previous.bottom = line.y;
      previous.height = previous.bottom - previous.top;
    } else {
      blocks.push({ ...base, text: line.text });
    }
  }

  return blocks;
}

function buildColumnBlocks(lines: RawLine[], pageWidth: number): RawBlock[] {
  const columnStarts: number[] = [];
  const assigned = new Map<RawLine, number>();
  const tolerance = Math.max(16, pageWidth * 0.04);

  for (const line of [...lines].sort((a, b) => a.x - b.x)) {
    const columnIndex = columnStarts.findIndex(
      (start) => Math.abs(start - line.x) <= tolerance
    );

    if (columnIndex === -1) {
      columnStarts.push(line.x);
      assigned.set(line, columnStarts.length - 1);
    } else {
      assigned.set(line, columnIndex);
    }
  }

  const columns: RawLine[][] = Array.from({ length: columnStarts.length }, () => []);
  for (const [line, columnIndex] of assigned) {
    columns[columnIndex].push(line);
  }

  return columns.flatMap((columnLines) => buildTextBlocks(columnLines));
}

async function extractImage(
  source: ImageSource,
  assetRef: string
): Promise<string | null> {
  const width = source.width ?? source.bitmap?.width;
  const height = source.height ?? source.bitmap?.height;
  const data = source.data ?? source.bitmap?.data;

  if (!width || !height || !data) return null;

  const channelCount = data.length / (width * height);
  if (![1, 2, 3, 4].includes(channelCount)) return null;
  const channels = channelCount as 1 | 2 | 3 | 4;

  const sharp = (await import("sharp")).default;
  const png = await sharp(data, {
      raw: {
        width,
        height,
        channels,
      },
  })
    .png()
    .toBuffer();

  const stored = await putFile(assetRef, png, "image/png");
  return stored.url;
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
  let title =
    typeof info.Title === "string" && info.Title.trim()
      ? info.Title
      : "Untitled Document";
  const language = typeof info.Language === "string" ? info.Language : "en";
  const totalPages: number = pdf.numPages;
  const OPS = pdfjsLib.OPS;
  const pages: PageContent[] = [];
  let elementCounter = 0;

  const nextId = () => {
    elementCounter++;
    return `el_${String(elementCounter).padStart(4, "0")}`;
  };

  // First pass — collect text and image events so heading inference can use
  // font evidence from the whole document, not one page at a time.
  for (let p = 1; p <= totalPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent({ includeMarkedContent: true });
    const taggedLines = groupTaggedParagraphs(
      textContent.items as Array<TextItem | MarkedContentItem>
    );
    const lines = taggedLines.length
      ? taggedLines
      : extractTextLines(textContent.items as TextItem[]);
    inferHeadingLevels(lines);

    const imageEvents: ImageEvent[] = [];
    let imageCounter = 0;

    try {
      const operatorList = await page.getOperatorList();
      const matrixStack: number[][] = [[1, 0, 0, 1, 0, 0]];

      for (let i = 0; i < operatorList.fnArray.length; i++) {
        const fn = operatorList.fnArray[i];
        const args = operatorList.argsArray[i] ?? [];

        if (fn === OPS.save) {
          matrixStack.push([...matrixStack[matrixStack.length - 1]]);
        } else if (fn === OPS.restore && matrixStack.length > 1) {
          matrixStack.pop();
        } else if (fn === OPS.transform && Array.isArray(args[0])) {
          const current = matrixStack[matrixStack.length - 1];
          const next = args[0] as number[];
          matrixStack[matrixStack.length - 1] = [
            next[0] * current[0] + next[1] * current[2],
            next[0] * current[1] + next[1] * current[3],
            next[2] * current[0] + next[3] * current[2],
            next[2] * current[1] + next[3] * current[3],
            next[4] * current[0] + next[5] * current[2] + current[4],
            next[4] * current[1] + next[5] * current[3] + current[5],
          ];
        } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
          let source: ImageSource | undefined;

          if (fn === OPS.paintInlineImageXObject) {
            source = args[0] as ImageSource;
          } else {
            try {
              source = page.objs.get(args[0]);
            } catch {
              console.warn(`Image object was not resolved on page ${p}: ${String(args[0])}`);
              continue;
            }
          }

          if (source) {
            imageCounter++;
            const matrix = matrixStack[matrixStack.length - 1];
            const top = Math.max(0, viewport.height - matrix[5]);
            const left = matrix[4];
            const right = matrix[4] + (source.width ?? 0) * matrix[0];

            try {
              const imageUrl = await extractImage(
                source,
                `images/${jobId}/img_p${p}_${String(imageCounter).padStart(4, "0")}.png`
              );

              if (imageUrl) {
                imageEvents.push({ assetRef: imageUrl, x: left, right, y: top });
              }
            } catch (error) {
              console.warn(`Image extraction skipped on page ${p}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.warn(`Operator list extraction skipped on page ${p}:`, error);
    }

    pages.push({
      page: p,
      width: viewport.width,
      height: viewport.height,
      lines,
      imageEvents,
    });
  }

  const allElements: DocumentElement[] = [];

  // Second pass — merge text blocks and image events into one reading order.
  for (const content of pages) {
    const textBlocks = buildColumnBlocks(content.lines, content.width);
    const imageQueue = [...content.imageEvents].sort((a, b) => b.y - a.y);
    const orderedEvents: Array<
      | { kind: "text"; block: RawBlock; y: number }
      | { kind: "image"; event: ImageEvent; y: number }
    > = [];

    for (const block of textBlocks) {
      while (imageQueue.length && imageQueue[0].y > block.top) {
        const event = imageQueue.shift()!;
        orderedEvents.push({ kind: "image", event, y: event.y });
      }
      orderedEvents.push({ kind: "text", block, y: block.top });
    }

    for (const event of imageQueue) {
      orderedEvents.push({ kind: "image", event, y: event.y });
    }

    for (const event of orderedEvents) {
      const id = nextId();

      if (event.kind === "image") {
        allElements.push({
          id,
          type: "image",
          asset_ref: event.event.assetRef,
          image_url: event.event.assetRef,
          alt_text: "",
          alt_text_source: "missing",
          is_decorative: null,
          reading_order: allElements.length + 1,
          page: content.page,
        });
        continue;
      }

      const block = event.block;
      const bbox = {
        x: block.x,
        y: content.height - block.top,
        w: block.right - block.x,
        h: block.height,
      };

      if (block.headingLevel !== null) {
        allElements.push({
          id,
          type: "heading",
          level: block.headingLevel,
          level_confidence: block.confidence,
          text: block.text ?? "",
          reading_order: allElements.length + 1,
          page: content.page,
          bbox,
        });
      } else if (block.list) {
        allElements.push({
          id,
          type: "list",
          ordered: block.list.ordered,
          items: block.list.items,
          reading_order: allElements.length + 1,
          page: content.page,
          bbox,
        });
      } else {
        allElements.push({
          id,
          type: "paragraph",
          text: block.text ?? "",
          reading_order: allElements.length + 1,
          page: content.page,
          bbox,
        });
      }
    }
  }

  // Keep the semantic hierarchy contiguous even when the PDF's visual styling
  // implies a jump such as h1 to h3.
  let previousHeadingLevel = 0;
  for (const element of allElements) {
    if (element.type !== "heading") continue;
    element.level =
      previousHeadingLevel === 0
        ? 1
        : Math.min(6, element.level > previousHeadingLevel ? previousHeadingLevel + 1 : element.level);
    previousHeadingLevel = element.level;
  }

  if (title === "Untitled Document") {
    const firstHeading = allElements.find((element) => element.type === "heading");
    if (firstHeading?.type === "heading" && firstHeading.text.trim()) {
      title = firstHeading.text;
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
