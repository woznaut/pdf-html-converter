import { NextRequest, NextResponse } from "next/server";
import { getLocalFilePath } from "@/lib/storage";
import { readFileSync } from "fs";

export const runtime = "nodejs";

const MIME_TYPES: Record<string, string> = {
  ".pdf":   "application/pdf",
  ".html":  "text/html",
  ".json":  "application/json",
  ".png":   "image/png",
  ".webp":  "image/webp",
  ".jpg":   "image/jpeg",
  ".jpeg":  "image/jpeg",
  ".gif":   "image/gif",
};

/**
 * GET /api/files/[...key]
 *
 * Serves files from local .data/files/ storage in local dev mode.
 * In production (Vercel Blob), files are served directly from the blob URL.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const { key } = await params;
  const relativeKey = key.join("/");
  const filePath = getLocalFilePath(relativeKey);

  if (!filePath) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const ext = relativeKey.split(".").pop()?.toLowerCase() ?? "";
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
  const data = readFileSync(filePath);

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
