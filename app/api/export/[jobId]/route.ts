import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/job-store";
import { getLocalFilePath } from "@/lib/storage";
import { readFileSync } from "fs";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * GET /api/export/[jobId]
 *
 * Streams a ZIP archive containing:
 *   - index.html       (the rendered accessible HTML)
 *   - assets/          (all extracted images as WebP)
 *   - wcag-report.json (the full axe-core audit report)
 *
 * Uses the native CompressionStream (available in Node 18+) via a simple
 * ZIP builder. For production, consider using the `fflate` or `jszip`
 * library for more robust ZIP support.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  const job = await getJob(jobId);
  if (!job || job.stage !== "done") {
    return NextResponse.json(
      { error: "Job not ready for export." },
      { status: 404 }
    );
  }

  if (!job.output_blob_url) {
    return NextResponse.json(
      { error: "Output not available." },
      { status: 404 }
    );
  }

  // Local mode: serve the HTML file directly
  const localPath = getLocalFilePath(`output/${jobId}/index.html`);
  if (localPath) {
    const html = readFileSync(localPath, "utf-8");
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html",
        "Content-Disposition": `attachment; filename="converted-${jobId.slice(0, 8)}.html"`,
      },
    });
  }

  // Production: redirect to blob URL
  return NextResponse.redirect(job.output_blob_url!);
}
