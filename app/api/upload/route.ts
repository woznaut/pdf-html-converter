import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { createJob } from "@/lib/job-store";
import { putFile } from "@/lib/storage";
import { randomUUID } from "crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const optionsRaw = formData.get("options") as string | null;

    if (!file || file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "A PDF file is required." },
        { status: 400 }
      );
    }

    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File must be 50 MB or less." },
        { status: 413 }
      );
    }

    const options = optionsRaw ? JSON.parse(optionsRaw) : {};
    const jobId = randomUUID();

    // Upload PDF to Vercel Blob
    const stored = await putFile(
      `pdfs/${jobId}/source.pdf`,
      Buffer.from(await file.arrayBuffer()),
      "application/pdf"
    );

    // Create job record in Redis
    await createJob(jobId, stored.url);

    const baseUrl = new URL(req.url).origin;

    // Kick off parsing after the response is sent, keeping the function alive
    after(async () => {
      try {
        const parseRes = await fetch(`${baseUrl}/api/parse/${jobId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ options }),
        });
        if (!parseRes.ok) {
          console.error(`Parse trigger failed for ${jobId}:`, parseRes.status);
        }
      } catch (err) {
        console.error(`Failed to kick off parse for job ${jobId}:`, err);
      }
    });

    return NextResponse.json({ jobId }, { status: 201 });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Internal server error during upload." },
      { status: 500 }
    );
  }
}
