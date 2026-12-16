import { NextRequest, NextResponse } from "next/server";
import { getJob, setStage, updateJob } from "@/lib/job-store";
import { renderToHTML } from "@/lib/html-renderer";
import { putFile } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/render/[jobId]
 *
 * Takes the reviewed + corrected document JSON from job store and renders
 * it to a complete, WCAG 2.1 AA conformant HTML file. The output is stored
 * in Vercel Blob and a download URL is saved to the job.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const job = await getJob(jobId);
    if (!job || !job.document) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    await setStage(jobId, "rendering", 88, "Rendering semantic HTML…");

    const html = renderToHTML(job.document, job.issues);

    // Store rendered HTML in Vercel Blob
    const htmlBlob = await putFile(
      `output/${jobId}/index.html`,
      Buffer.from(html, "utf-8"),
      "text/html",
      { allowOverwrite: true }
    );

    // Store WCAG issues as a JSON report
    const reportBlob = await putFile(
      `output/${jobId}/wcag-report.json`,
      Buffer.from(JSON.stringify(job.issues, null, 2), "utf-8"),
      "application/json",
      { allowOverwrite: true }
    );

    await updateJob(jobId, {
      output_blob_url: htmlBlob.url,
    });

    await setStage(jobId, "done", 100, "HTML generated successfully");

    return NextResponse.json({
      ok: true,
      htmlUrl:    htmlBlob.url,
      reportUrl:  reportBlob.url,
    });
  } catch (err) {
    console.error("Render error:", err);
    await setStage(
      jobId,
      "error",
      0,
      `Render failed: ${err instanceof Error ? err.message : String(err)}`
    );
    return NextResponse.json({ error: "Render failed." }, { status: 500 });
  }
}
