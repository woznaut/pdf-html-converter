import { NextRequest, NextResponse } from "next/server";
import { getJob, updateJob, setStage } from "@/lib/job-store";
import { auditDocument } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/audit/[jobId]
 *
 * Runs a static WCAG 2.1 AA audit on the document elements. This catches
 * structural issues (missing alt text, heading level skips) before rendering.
 * A full axe-core audit runs on the rendered HTML at export time.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const job = await getJob(jobId);
    if (!job?.document) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    await setStage(jobId, "auditing", 82, "Running WCAG 2.1 AA audit…");

    const issues = auditDocument(job.document.elements);

    await updateJob(jobId, { issues });
    await setStage(
      jobId,
      "review",
      85,
      `Audit complete: ${issues.filter((i) => i.severity === "error").length} errors, ${issues.filter((i) => i.severity === "warning").length} warnings`
    );

    return NextResponse.json({ ok: true, issues: issues.length });
  } catch (err) {
    console.error("Audit error:", err);
    await setStage(jobId, "error", 0, `Audit failed: ${err instanceof Error ? err.message : String(err)}`);
    return NextResponse.json({ error: "Audit failed." }, { status: 500 });
  }
}
