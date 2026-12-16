import { NextRequest, NextResponse } from "next/server";
import { getJob, updateJob, setStage } from "@/lib/job-store";
import type { DocumentElement } from "@/lib/schema";
import type { WCAGIssue } from "@/lib/schema";

export const runtime = "nodejs";

/**
 * GET /api/review/[jobId]   — fetch current enriched JSON for the review UI
 * POST /api/review/[jobId]  — save human corrections back to job store
 */

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = await getJob(jobId);
  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }
  return NextResponse.json(job);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const job = await getJob(jobId);
    if (!job || !job.document) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    const body = await req.json() as {
      corrections?: Array<{ elementId: string; altText?: string; isDecorative?: boolean; headingLevel?: number }>;
      resolvedIssues?: WCAGIssue[];
      elements?: DocumentElement[];
    };

    // If the client sends the full corrected elements array, use it directly
    if (body.elements && Array.isArray(body.elements)) {
      await updateJob(jobId, {
        document: { ...job.document, elements: body.elements },
        issues: body.resolvedIssues ?? job.issues,
      });
      return NextResponse.json({ ok: true });
    }

    let updatedElements = [...job.document.elements];

    // Apply alt text / heading level corrections from review UI
    if (body.corrections) {
      for (const correction of body.corrections) {
        const idx = updatedElements.findIndex((e) => e.id === correction.elementId);
        if (idx === -1) continue;

        const el = updatedElements[idx];

        if (el.type === "image") {
          if (correction.altText !== undefined) {
            updatedElements[idx] = {
              ...el,
              alt_text: correction.altText,
              alt_text_source: "human_reviewed",
              is_decorative: correction.isDecorative ?? el.is_decorative,
            };
          }
        }

        if (el.type === "heading" && correction.headingLevel !== undefined) {
          updatedElements[idx] = {
            ...el,
            level: correction.headingLevel,
            level_confidence: 1.0,
          };
        }
      }
    }

    // Update remaining issues
    const remainingIssues = body.resolvedIssues ?? job.issues;

    await updateJob(jobId, {
      document: { ...job.document, elements: updatedElements },
      issues: remainingIssues,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Review save error:", err);
    return NextResponse.json(
      { error: "Failed to save review corrections." },
      { status: 500 }
    );
  }
}
