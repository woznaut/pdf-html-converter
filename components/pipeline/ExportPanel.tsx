"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Job } from "@/lib/schema";

interface ExportPanelProps {
  job: Job;
}

export default function ExportPanel({ job }: ExportPanelProps) {
  const doc = job.document;
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<
    "idle" | "copying" | "copied" | "error"
  >("idle");
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPreview() {
      try {
        const res = await fetch(`/api/preview/${job.id}`);
        if (!res.ok) throw new Error("The preview could not be loaded.");
        const html = await res.text();
        if (active) {
          setPreviewHtml(html);
          setPreviewError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setPreviewError(
            err instanceof Error ? err.message : "The preview could not be loaded."
          );
        }
      }
    }

    loadPreview();
    return () => {
      active = false;
    };
  }, [job.id]);

  async function copyHTML() {
    setCopyState("copying");
    setCopyError(null);

    try {
      const response = await fetch(`/api/export/${job.id}?format=html`, {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("The HTML could not be loaded for copying.");
      }

      const html = await response.text();
      await writeClipboardText(html);
      setCopyState("copied");
    } catch (error: unknown) {
      setCopyState("error");
      setCopyError(
        error instanceof Error
          ? error.message
          : "Copying the HTML did not complete."
      );
    }
  }

  async function writeClipboardText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some browsers block the async clipboard API in embedded or
      // permission-restricted contexts. Fall back to a temporary selection.
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();

      try {
        if (!document.execCommand("copy")) {
          throw new Error("Your browser blocked copying. Use the preview to copy manually.");
        }
      } finally {
        textarea.remove();
      }
    }
  }

  const imageCount =
    doc?.elements.filter((element) => element.type === "image").length ?? 0;
  const errorCount = job.issues.filter((issue) => issue.severity === "error").length;
  const warningCount = job.issues.filter((issue) => issue.severity === "warning").length;

  const summary = [
    { label: "Elements", value: doc?.elements.length ?? 0 },
    { label: "Images", value: imageCount },
    { label: "Automated errors", value: errorCount },
    { label: "Automated warnings", value: warningCount },
  ];

  const files = [
    {
      name: "index.html",
      description: "Portable semantic HTML with local image references",
      size: "HTML",
    },
    {
      name: "wcag-report.json",
      description: "The automated accessibility findings",
      size: "JSON",
    },
    {
      name: "Extracted images",
      description: `${imageCount} image${imageCount !== 1 ? "s" : ""} from the PDF`,
      size: "Images",
    },
  ];

  return (
    <div>
      <h1 className="page-title">Export ready</h1>
      <p className="lede">
        Your PDF has been converted to semantic HTML. Review the preview, copy
        the HTML, or download the complete export package.
      </p>

      <section aria-labelledby="generated-preview-heading">
        <h2 id="generated-preview-heading" className="section-title">
          Generated HTML preview
        </h2>
        {previewError ? (
          <p role="alert" className="alert alert--error">
            {previewError}
          </p>
        ) : previewHtml ? (
          <iframe
            srcDoc={previewHtml}
            sandbox=""
            title="Preview of the generated accessible HTML"
            className="preview-frame"
          />
        ) : (
          <p role="status" className="alert">
            Loading preview
          </p>
        )}
      </section>

      <div className="stat-grid">
        {summary.map((stat) => (
          <div key={stat.label} className="card stat-card">
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      <section className="panel" aria-labelledby="output-package-heading">
        <div className="panel-header panel-header--blue">
          <h2 id="output-package-heading" className="panel-title">
            Output package
          </h2>
          <span className="panel-meta">
            {doc?.title ?? "Converted document"}
          </span>
        </div>
        <div className="table-scroll">
          <table className="table">
            <caption className="visually-hidden">Generated output files</caption>
            <thead>
              <tr>
                <th scope="col">File</th>
                <th scope="col">Description</th>
                <th scope="col">Format</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.name}>
                  <td className="inline-code">{file.name}</td>
                  <td>{file.description}</td>
                  <td>{file.size}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="alert alert--warning">
        <strong>Conformance note:</strong> This output was generated using
        automated tools and AI-assisted alt text. Automated tools cannot detect
        every WCAG issue. Manual testing with assistive technology is
        recommended before publishing.
      </div>

      <div className="action-bar">
        <a href={`/api/export/${job.id}`} className="button button-primary" download>
          Download ZIP
        </a>
        <a
          href={`/api/preview/${job.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="button button-secondary"
        >
          Open preview in a new tab
        </a>
        <button
          type="button"
          className="button button-secondary"
          onClick={copyHTML}
          disabled={copyState === "copying"}
        >
          {copyState === "copying" ? "Copying HTML…" : "Copy HTML"}
        </button>
        <Link href="/" className="button button-neutral">
          Convert another PDF
        </Link>
      </div>

      {copyState === "copied" ? (
        <p role="status" className="alert alert--success">
          HTML copied to your clipboard.
        </p>
      ) : null}
      {copyState === "error" && copyError ? (
        <p role="alert" className="alert alert--error">
          {copyError}
        </p>
      ) : null}
    </div>
  );
}
