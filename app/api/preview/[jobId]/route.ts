import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/job-store";
import { getLocalFilePath } from "@/lib/storage";
import { readFileSync } from "fs";

export const runtime = "nodejs";

/**
 * GET /api/preview/[jobId]
 *
 * Serves the rendered HTML inline for browser preview.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = await getJob(jobId);

  if (!job || job.stage !== "done") {
    return NextResponse.json(
      { error: "Preview not available." },
      { status: 404 }
    );
  }

  // Local mode: read from filesystem
  const localPath = getLocalFilePath(`output/${jobId}/index.html`);
  if (localPath) {
    const html = readFileSync(localPath, "utf-8");
    return new NextResponse(html, {
      headers: { "Content-Type": "text/html" },
    });
  }

  // Production: redirect to blob URL
  if (job.output_blob_url) {
    return NextResponse.redirect(job.output_blob_url);
  }

  return NextResponse.json({ error: "Output not found." }, { status: 404 });
}
