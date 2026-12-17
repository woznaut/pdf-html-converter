import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "fs";
import { zipSync } from "fflate";
import { getJob } from "@/lib/job-store";
import { getLocalFilePath, readFileBytes } from "@/lib/storage";
import type { ImageElement } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 30;

type ZipFiles = Record<string, Uint8Array>;

function extensionFromSource(source: string): string {
  try {
    const pathname = new URL(source, "https://pdf-html-converter.invalid").pathname;
    const match = /\.([a-z0-9]+)$/i.exec(pathname);
    return match ? `.${match[1].toLowerCase()}` : ".png";
  } catch {
    return ".png";
  }
}

function localKeyFromSource(source: string): string | null {
  const marker = "/api/files/";
  const index = source.indexOf(marker);
  if (index === -1) return null;
  return source.slice(index + marker.length).split("?")[0] || null;
}

function uniqueImageName(source: string, usedNames: Set<string>): string {
  try {
    const pathname = new URL(source, "https://pdf-html-converter.invalid").pathname;
    const originalName = pathname.split("/").pop() || "image.png";
    const sanitized = originalName.replace(/[^a-z0-9._-]/gi, "-").toLowerCase();
    const extension = extensionFromSource(sanitized);
    const stem = sanitized.slice(0, -extension.length) || "image";
    let name = `images/${stem}${extension}`;
    let counter = 1;

    while (usedNames.has(name)) {
      name = `images/${stem}-${counter}${extension}`;
      counter += 1;
    }
    usedNames.add(name);
    return name;
  } catch {
    const name = `images/image-${usedNames.size + 1}.png`;
    usedNames.add(name);
    return name;
  }
}

function replaceAll(value: string, search: string, replacement: string): string {
  return value.split(search).join(replacement);
}

function makePortableHTML(html: string, imagePaths: Map<string, string>): string {
  let portable = html;
  for (const [source, destination] of imagePaths) {
    portable = replaceAll(portable, source, destination);
  }
  return portable;
}

async function readImage(
  source: string,
  requestOrigin: string
): Promise<Uint8Array | null> {
  const localKey = localKeyFromSource(source);
  if (localKey) {
    const bytes = await readFileBytes(localKey);
    if (bytes) return new Uint8Array(bytes);
  }

  try {
    const url = /^https?:\/\//i.test(source)
      ? source
      : new URL(source, requestOrigin).toString();
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = await getJob(jobId);

  if (!job || job.stage !== "done" || !job.document) {
    return NextResponse.json({ error: "Job not ready for export." }, { status: 404 });
  }

  try {
    const localOutputPath = getLocalFilePath(`output/${jobId}/index.html`);
    const html =
      (localOutputPath ? readLocalHTML(localOutputPath) : null) ??
      (job.output_blob_url ? await fetchText(job.output_blob_url) : null);

    if (!html) {
      return NextResponse.json({ error: "Output not available." }, { status: 404 });
    }

    const usedNames = new Set(["index.html", "wcag-report.json"]);
    const imagePaths = new Map<string, string>();
    const imageElements = job.document.elements.filter(
      (element): element is ImageElement => element.type === "image"
    );

    for (const element of imageElements) {
      const source = element.image_url ?? element.asset_ref;
      const destination = uniqueImageName(source, usedNames);
      imagePaths.set(source, destination);
      if (element.asset_ref && element.asset_ref !== source) {
        imagePaths.set(element.asset_ref, destination);
      }
    }

    const portableHTML = makePortableHTML(html, imagePaths);
    if (req.nextUrl.searchParams.get("format") === "html") {
      return new NextResponse(portableHTML, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const zip: ZipFiles = {
      "index.html": new TextEncoder().encode(portableHTML),
      "wcag-report.json": new TextEncoder().encode(
        JSON.stringify(job.issues, null, 2)
      ),
    };

    for (const element of imageElements) {
      const source = element.image_url ?? element.asset_ref;
      const destination = imagePaths.get(source);
      if (!destination || zip[destination]) continue;

      const bytes = await readImage(source, req.nextUrl.origin);
      if (bytes) {
        zip[destination] = bytes;
      }
    }

    const archive = zipSync(zip, { level: 6 });
    return new NextResponse(archive, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="pdf-html-${jobId.slice(0, 8)}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: "The export package could not be created." },
      { status: 500 }
    );
  }
}

function readLocalHTML(path: string): string | null {
  try {
    return readFileSync(path, "utf-8");
  } catch {
    return null;
  }
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}
