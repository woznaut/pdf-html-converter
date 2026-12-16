"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { Job } from "@/lib/schema";

const STAGE_LABELS: Record<string, string> = {
  queued: "Queued",
  parsing: "Parsing PDF",
  classifying: "Classifying elements",
  ordering: "Resolving reading order",
  enriching: "Enriching with AI",
  auditing: "Running WCAG audit",
  review: "Ready for review",
  rendering: "Rendering HTML",
  done: "Complete",
  error: "Error",
};

interface ProcessingPanelProps {
  job: Job;
}

export default function ProcessingPanel({ job }: ProcessingPanelProps) {
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [job.log]);

  const stageLabel = STAGE_LABELS[job.stage] ?? job.stage;
  const isError = job.stage === "error";

  return (
    <div>
      <h1 className="page-title">{isError ? "Conversion error" : "Processing"}</h1>
      <p role="status" className="progress-stage">
        {stageLabel}
      </p>

      <div
        role="progressbar"
        aria-valuenow={job.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Conversion progress: ${job.progress}%`}
        className="progress-track"
      >
        <div
          className={`progress-fill${isError ? " progress-fill--error" : ""}`}
          style={{ width: `${job.progress}%` }}
        />
      </div>

      <section className="panel" style={{ marginTop: 28 }} aria-labelledby="pipeline-log-heading">
        <div className="panel-header panel-header--blue">
          <h2 id="pipeline-log-heading" className="panel-title">
            Pipeline log
          </h2>
          <span className="panel-meta">Job {job.id.slice(0, 8)}</span>
        </div>
        <div ref={logRef} role="log" aria-label="Processing log" className="log">
          {job.log.length === 0 ? (
            <div className="log-entry">
              <span className="pulse-dot" aria-hidden="true">
                &bull;
              </span>
              Initialising
            </div>
          ) : (
            job.log.map((line, index) => (
              <div key={`${index}-${line}`} className="log-entry">
                <span className="log-icon" aria-hidden="true">
                  &check;
                </span>
                {line}
              </div>
            ))
          )}

          {!isError && job.stage !== "done" && job.stage !== "review" && (
            <div className="log-entry" aria-hidden="true">
              <span className="pulse-dot">&bull;</span>
              {stageLabel}
            </div>
          )}
        </div>
      </section>

      {isError && job.error && (
        <div role="alert" className="alert alert--error">
          <strong>Error:</strong> {job.error}
          <br />
          <Link href="/" className="text-link">
            Start over
          </Link>
        </div>
      )}
    </div>
  );
}
