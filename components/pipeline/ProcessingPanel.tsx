"use client";

import { useEffect, useRef } from "react";
import type { Job } from "@/lib/schema";

const STAGE_LABELS: Record<string, string> = {
  queued:      "Queued",
  parsing:     "Parsing PDF",
  classifying: "Classifying elements",
  ordering:    "Resolving reading order",
  enriching:   "Enriching with AI",
  auditing:    "Running WCAG audit",
  review:      "Ready for review",
  rendering:   "Rendering HTML",
  done:        "Complete",
  error:       "Error",
};

interface ProcessingPanelProps {
  job: Job;
}

export default function ProcessingPanel({ job }: ProcessingPanelProps) {
  const logRef = useRef<HTMLDivElement>(null);

  // Auto-scroll log to bottom
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [job.log]);

  const stageLabel = STAGE_LABELS[job.stage] ?? job.stage;
  const isError = job.stage === "error";

  return (
    <div style={{ maxWidth: 660, margin: "0 auto" }}>
      <h1
        style={{
          fontFamily: "'Teko', sans-serif",
          fontSize: 32,
          fontWeight: 700,
          color: "#182B49",
          letterSpacing: 0.5,
          marginBottom: 6,
        }}
      >
        {isError ? "CONVERSION ERROR" : "PROCESSING"}
      </h1>

      {/* Stage + progress bar */}
      <div
        style={{
          fontFamily: "'Roboto', sans-serif",
          fontSize: 14,
          color: "#767676",
          marginBottom: 16,
        }}
        aria-live="polite"
        aria-atomic="true"
      >
        {stageLabel}…
      </div>

      <div
        role="progressbar"
        aria-valuenow={job.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Conversion progress: ${job.progress}%`}
        style={{
          background: "#E5E5E5",
          borderRadius: 4,
          height: 8,
          marginBottom: 28,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            background: isError ? "#C0392B" : "#00629B",
            width: `${job.progress}%`,
            height: "100%",
            borderRadius: 4,
            transition: "width 0.4s ease",
          }}
        />
      </div>

      {/* Pipeline log */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E5E5E5",
          borderRadius: 8,
          overflow: "hidden",
          marginBottom: 24,
        }}
      >
        <div
          style={{
            background: "#182B49",
            padding: "10px 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 12,
              color: "#FFCD00",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          >
            Pipeline Log
          </span>
          <span
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 11,
              color: "#aac0d8",
            }}
          >
            Job {job.id.slice(0, 8)}
          </span>
        </div>

        <div
          ref={logRef}
          aria-live="polite"
          aria-label="Processing log"
          style={{
            padding: 16,
            maxHeight: 280,
            overflowY: "auto",
            background: "#FAFAFA",
          }}
        >
          {job.log.length === 0 ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#767676",
                fontFamily: "monospace",
                fontSize: 13,
              }}
            >
              <span className="pulse-dot">●</span> Initialising…
            </div>
          ) : (
            job.log.map((line, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 10,
                  fontFamily: "monospace",
                  fontSize: 13,
                  color: "#212121",
                }}
              >
                <span
                  style={{
                    color: "#6E963B",
                    flexShrink: 0,
                    fontSize: 14,
                  }}
                  aria-hidden="true"
                >
                  ✓
                </span>
                {line}
              </div>
            ))
          )}

          {/* Pending indicator for in-progress stages */}
          {!isError && job.stage !== "done" && job.stage !== "review" && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#00629B",
                fontFamily: "monospace",
                fontSize: 13,
                marginTop: job.log.length > 0 ? 10 : 0,
              }}
              aria-hidden="true"
            >
              <span className="pulse-dot">●</span>
              {stageLabel}…
            </div>
          )}
        </div>
      </div>

      {/* Error detail */}
      {isError && job.error && (
        <div
          role="alert"
          style={{
            background: "#FDEDEC",
            border: "1px solid #C0392B44",
            borderLeft: "4px solid #C0392B",
            borderRadius: 6,
            padding: "14px 16px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 14,
            color: "#C0392B",
            lineHeight: 1.6,
          }}
        >
          <strong>Error:</strong> {job.error}
          <br />
          <a
            href="/"
            style={{
              color: "#C0392B",
              marginTop: 8,
              display: "inline-block",
              fontWeight: 700,
            }}
          >
            ← Start over
          </a>
        </div>
      )}
    </div>
  );
}
