import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/job-store";

export const runtime = "nodejs";

/**
 * GET /api/status/[jobId]
 *
 * Returns the current job state. The client polls this endpoint every 2s
 * while the pipeline is running. Supports Server-Sent Events (SSE) via
 * the Accept: text/event-stream header for clients that prefer streaming.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = await getJob(jobId);

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const acceptsSSE = req.headers.get("accept")?.includes("text/event-stream");

  if (acceptsSSE) {
    // Server-Sent Events — stream job state until done or error
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: object) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        };

        let currentJob = job;
        send(currentJob);

        // Poll KV every 1.5s and emit updates
        while (
          currentJob.stage !== "done" &&
          currentJob.stage !== "review" &&
          currentJob.stage !== "error"
        ) {
          await new Promise((r) => setTimeout(r, 1500));
          const updated = await getJob(jobId);
          if (!updated) break;
          if (updated.updated_at !== currentJob.updated_at) {
            currentJob = updated;
            send(currentJob);
          }
        }

        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type":  "text/event-stream",
        "Cache-Control": "no-cache",
        Connection:      "keep-alive",
      },
    });
  }

  // Standard JSON polling response
  return NextResponse.json(job);
}
