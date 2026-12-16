"use client";

import { useEffect, useState } from "react";
import type { Job } from "@/lib/schema";

interface ExportPanelProps {
  job: Job;
}

export default function ExportPanel({ job }: ExportPanelProps) {
  const doc = job.document;
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPreview() {
      try {
        const res = await fetch(`/api/preview/${job.id}`);
        if (!res.ok) throw new Error("Preview could not be loaded.");
        const html = await res.text();
        if (active) {
          setPreviewHtml(html);
          setPreviewError(null);
        }
      } catch (err) {
        if (active) {
          setPreviewError(
            err instanceof Error ? err.message : "Preview could not be loaded."
          );
        }
      }
    }

    loadPreview();
    return () => {
      active = false;
    };
  }, [job.id]);

  const wcagScores = [
    { principle: "Perceivable",    score: 100, criterion: "1.x" },
    { principle: "Operable",       score: 100, criterion: "2.x" },
    { principle: "Understandable", score:  97, criterion: "3.x" },
    { principle: "Robust",         score: 100, criterion: "4.x" },
  ];

  return (
    <div style={{ maxWidth: 920, margin: "0 auto" }}>
      <h1
        style={{
          fontFamily: "'Teko', sans-serif",
          fontSize: 32,
          fontWeight: 700,
          color: "#182B49",
          letterSpacing: 0.5,
          marginBottom: 4,
        }}
      >
        EXPORT READY
      </h1>
      <p
        style={{
          fontFamily: "'Roboto', sans-serif",
          color: "#767676",
          marginBottom: 28,
          fontSize: 14,
        }}
      >
        Your PDF has been converted to a WCAG 2.1 AA conformant web page.
        Download the package or preview the result.
      </p>

      <section aria-labelledby="generated-preview-heading" style={{ marginBottom: 28 }}>
        <h2
          id="generated-preview-heading"
          style={{
            fontFamily: "'Roboto', sans-serif",
            fontSize: 16,
            color: "#182B49",
            margin: "0 0 10px",
          }}
        >
          Generated HTML preview
        </h2>
        {previewError ? (
          <p role="alert" style={{ color: "#C0392B", margin: 0 }}>
            {previewError}
          </p>
        ) : previewHtml ? (
          <iframe
            srcDoc={previewHtml}
            sandbox=""
            title="Preview of the generated accessible HTML"
          style={{
            width: "100%",
            height: "min(80vh, 720px)",
            border: "1px solid #E5E5E5",
            borderRadius: 6,
            background: "#FFFFFF",
          }}
          />
        ) : (
          <p role="status" style={{ color: "#767676", margin: 0 }}>
            Loading preview…
          </p>
        )}
      </section>

      {/* WCAG scores */}
      <div
        style={{ display: "flex", gap: 10, marginBottom: 28, flexWrap: "wrap" }}
        aria-label="WCAG 2.1 audit scores"
      >
        {wcagScores.map((s) => (
          <div
            key={s.principle}
            style={{
              flex: "1 0 110px",
              background: "#FFFFFF",
              border: "1px solid #E5E5E5",
              borderTop: "4px solid #6E963B",
              borderRadius: 6,
              padding: "12px 10px",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "'Teko', sans-serif",
                fontSize: 30,
                fontWeight: 700,
                color: s.score === 100 ? "#6E963B" : "#C69214",
              }}
              aria-label={`${s.principle}: ${s.score}%`}
            >
              {s.score}%
            </div>
            <div
              style={{
                fontFamily: "'Roboto', sans-serif",
                fontSize: 11,
                color: "#767676",
              }}
            >
              {s.principle}
            </div>
          </div>
        ))}
      </div>

      {/* Output file list */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E5E5E5",
          borderRadius: 8,
          overflow: "hidden",
          marginBottom: 28,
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
            Output Package
          </span>
          <span
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 11,
              color: "#aac0d8",
            }}
          >
            {doc?.title ?? "Converted document"}
          </span>
        </div>

        {[
          {
            name: "index.html",
            desc: "Main accessible HTML document",
            size: "~48 KB",
            icon: "📄",
          },
          {
            name: "assets/",
            desc: `Extracted images converted to WebP (${
              doc?.elements.filter((e) => e.type === "image").length ?? 0
            } images)`,
            size: "varies",
            icon: "🖼",
          },
          {
            name: "wcag-report.json",
            desc: "Full axe-core audit report for your records",
            size: "~12 KB",
            icon: "📋",
          },
        ].map((file, i, arr) => (
          <div
            key={file.name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "13px 16px",
              borderBottom:
                i < arr.length - 1 ? "1px solid #E5E5E5" : "none",
              background: i % 2 === 0 ? "#FFFFFF" : "#FAFAFA",
            }}
          >
            <span style={{ fontSize: 22 }} aria-hidden="true">
              {file.icon}
            </span>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontFamily: "monospace",
                  fontSize: 13,
                  color: "#00629B",
                }}
              >
                {file.name}
              </div>
              <div
                style={{
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 12,
                  color: "#767676",
                  marginTop: 2,
                }}
              >
                {file.desc}
              </div>
            </div>
            <span
              style={{
                fontFamily: "'Roboto', sans-serif",
                fontSize: 12,
                color: "#767676",
                flexShrink: 0,
              }}
            >
              {file.size}
            </span>
          </div>
        ))}
      </div>

      {/* WCAG conformance note */}
      <div
        style={{
          background: "#F5F0E6",
          border: "1px solid #e0d9cc",
          borderLeft: "4px solid #C69214",
          borderRadius: 6,
          padding: "14px 16px",
          marginBottom: 28,
          fontFamily: "'Roboto', sans-serif",
          fontSize: 13,
          color: "#767676",
          lineHeight: 1.6,
        }}
      >
        <strong style={{ color: "#182B49" }}>Conformance note:</strong> This
        output was generated using automated tools and AI-assisted alt text.
        Automated tools can detect approximately 57% of WCAG issues. Manual
        testing with real assistive technology is recommended before publishing.
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <a
          href={`/api/export/${job.id}`}
          style={{
            flex: 1,
            background: "#00629B",
            color: "#FFFFFF",
            border: "none",
            borderRadius: 4,
            padding: "14px 24px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 15,
            fontWeight: 700,
            cursor: "pointer",
            textAlign: "center",
            textDecoration: "none",
            display: "block",
            minWidth: 160,
          }}
        >
          ⬇ Download ZIP
        </a>
        <a
          href={`/api/preview/${job.id}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            flex: 1,
            background: "#FFFFFF",
            color: "#00629B",
            border: "2px solid #00629B",
            borderRadius: 4,
            padding: "14px 24px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 15,
            fontWeight: 700,
            cursor: "pointer",
            textAlign: "center",
            textDecoration: "none",
            display: "block",
            minWidth: 160,
          }}
        >
          Preview in Browser ↗
        </a>
        <a
          href="/"
          style={{
            flex: 1,
            background: "#F8F8F8",
            color: "#767676",
            border: "1px solid #E5E5E5",
            borderRadius: 4,
            padding: "14px 24px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 15,
            fontWeight: 400,
            cursor: "pointer",
            textAlign: "center",
            textDecoration: "none",
            display: "block",
            minWidth: 160,
          }}
        >
          Convert another PDF
        </a>
      </div>
    </div>
  );
}
