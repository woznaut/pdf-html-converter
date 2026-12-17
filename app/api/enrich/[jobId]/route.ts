import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getAIModel } from "@/lib/ai";
import { getJob, updateJob, setStage } from "@/lib/job-store";
import { auditDocument } from "@/lib/audit";
import type { ImageElement } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/enrich/[jobId]
 *
 * For each image element in the document JSON that is missing alt text,
 * fetches the image from Vercel Blob and sends it to the AI gateway to
 * generate a descriptive alt text string.
 *
 * Also checks colour contrast ratios and sets is_decorative hints.
 */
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

    await setStage(jobId, "enriching", 55, "Starting AI enrichment…");

    const imageElements = job.document.elements.filter(
      (el): el is ImageElement => el.type === "image"
    );

    const needsAltText = imageElements.filter(
      (el) => !el.alt_text || el.alt_text_source === "missing"
    );

    await setStage(
      jobId,
      "enriching",
      60,
      `Found ${needsAltText.length} image(s) needing alt text`
    );

    const updatedElements = [...job.document.elements];

    for (let i = 0; i < needsAltText.length; i++) {
      const el = needsAltText[i];

      try {
        const baseUrl =
          process.env.BLOB_BASE_URL ||
          (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : new URL(req.url).origin);
        const storedUrl = el.image_url ?? `/api/files/${el.asset_ref}`;
        const imageUrl = storedUrl.startsWith("http")
          ? storedUrl
          : new URL(storedUrl, baseUrl).toString();
        const imageRes = await fetch(imageUrl);

        if (!imageRes.ok) {
          // Can't fetch image — mark as missing
          const idx = updatedElements.findIndex((e) => e.id === el.id);
          if (idx !== -1) {
            (updatedElements[idx] as ImageElement).alt_text_source = "missing";
          }
          continue;
        }

        const imageBuffer = await imageRes.arrayBuffer();
        const base64Image = Buffer.from(imageBuffer).toString("base64");
        const mimeType = imageRes.headers.get("content-type") ?? "image/webp";

        // Generate alt text via the AI gateway
        const result = await generateText({
          model: getAIModel(),
          maxOutputTokens: 200,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  image: base64Image,
                  mediaType: mimeType,
                },
                {
                  type: "text",
                  text: `You are an accessibility expert writing alt text for images in a converted PDF document.

Write concise, descriptive alt text for this image. Follow WCAG 2.1 guidelines:
- Describe the purpose and content, not the appearance
- For charts/graphs: describe the data trend and key values
- For photos: describe the subject and context
- Keep it under 125 characters where possible
- Do NOT start with "Image of" or "Picture of"
- If this is purely decorative (lines, borders, backgrounds), respond with exactly: DECORATIVE

Respond with ONLY the alt text string or DECORATIVE. No explanation.`,
                },
              ],
            },
          ],
        });

        const altText = result.text.trim();

        const idx = updatedElements.findIndex((e) => e.id === el.id);
        if (idx !== -1) {
          const imgEl = updatedElements[idx] as ImageElement;
          if (altText === "DECORATIVE") {
            imgEl.is_decorative = true;
            imgEl.alt_text = "";
            imgEl.alt_text_source = "ai_generated";
          } else {
            imgEl.alt_text = altText;
            imgEl.alt_text_source = "ai_generated";
            imgEl.is_decorative = false;
          }
        }

        const pct = 60 + Math.round(((i + 1) / needsAltText.length) * 20);
        await setStage(
          jobId,
          "enriching",
          pct,
          `Alt text generated for image ${i + 1}/${needsAltText.length}`
        );
      } catch (imgErr) {
        console.error(`Alt text failed for ${el.id}:`, imgErr);
        // Continue — flag the element for human review
        const idx = updatedElements.findIndex((e) => e.id === el.id);
        if (idx !== -1) {
          (updatedElements[idx] as ImageElement).alt_text_source = "missing";
        }
      }
    }

    // Write enriched elements back to job
    await updateJob(jobId, {
      document: {
        ...job.document,
        elements: updatedElements,
      },
    });

    await setStage(jobId, "auditing", 82, "Enrichment complete — running WCAG audit");

    // Run audit inline (it's a fast static check)
    const issues = auditDocument(updatedElements);
    await updateJob(jobId, { issues });
    await setStage(
      jobId,
      "review",
      85,
      `Audit complete: ${issues.filter((i) => i.severity === "error").length} errors, ${issues.filter((i) => i.severity === "warning").length} warnings`
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Enrichment error:", err);
    await setStage(
      jobId,
      "error",
      0,
      `Enrichment failed: ${err instanceof Error ? err.message : String(err)}`
    );
    return NextResponse.json({ error: "Enrichment failed." }, { status: 500 });
  }
}
