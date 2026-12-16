"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { Job } from "@/lib/schema";
import ProgressStepper from "@/components/pipeline/ProgressStepper";
import ProcessingPanel from "@/components/pipeline/ProcessingPanel";
import ReviewPanel from "@/components/review/ReviewPanel";
import ExportPanel from "@/components/pipeline/ExportPanel";

const POLL_INTERVAL = 2000; // ms

export default function JobPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshJobStage() {
    const res = await fetch(`/api/status/${jobId}`);
    if (!res.ok) return;
    setJob(await res.json());
  }

  useEffect(() => {
    if (!jobId) return;

    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const res = await fetch(`/api/status/${jobId}`);
        if (!res.ok) {
          setError("Job not found.");
          return;
        }
        const data: Job = await res.json();
        setJob(data);

        // Keep polling if still processing
        if (
          data.stage !== "done" &&
          data.stage !== "review" &&
          data.stage !== "error"
        ) {
          timer = setTimeout(poll, POLL_INTERVAL);
        }

        // If pipeline reaches review stage, trigger enrichment → audit → review
        if (data.stage === "review" || data.stage === "done") {
          // Already handled server-side — just show the result
        }
      } catch {
        setError("Failed to fetch job status.");
      }
    }

    poll();
    return () => clearTimeout(timer);
  }, [jobId]);

  if (error) {
    return (
      <div
        role="alert"
        style={{
          maxWidth: 600,
          margin: "40px auto",
          background: "#FDEDEC",
          border: "1px solid #C0392B44",
          borderLeft: "4px solid #C0392B",
          borderRadius: 6,
          padding: 24,
          fontFamily: "'Roboto', sans-serif",
        }}
      >
        <strong style={{ color: "#C0392B" }}>Error:</strong> {error}
        <br />
        <a
          href="/"
          style={{
            color: "#C0392B",
            marginTop: 12,
            display: "inline-block",
            fontWeight: 700,
          }}
        >
          ← Start over
        </a>
      </div>
    );
  }

  if (!job) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading job status"
        style={{
          display: "flex",
          justifyContent: "center",
          padding: "80px 0",
          fontFamily: "'Roboto', sans-serif",
          color: "#767676",
        }}
      >
        Loading…
      </div>
    );
  }

  return (
    <>
      <ProgressStepper stage={job.stage} />

      {/* Processing stages */}
      {job.stage !== "review" && job.stage !== "done" && (
        <ProcessingPanel job={job} />
      )}

      {/* Review stage */}
      {job.stage === "review" && (
        <ReviewPanel job={job} onExportReady={refreshJobStage} />
      )}

      {/* Done */}
      {job.stage === "done" && (
        <ExportPanel job={job} />
      )}
    </>
  );
}
