"use client";

import { useRef, useState } from "react";
import type { Job, DocumentElement, WCAGIssue, ImageElement } from "@/lib/schema";

function AltTextEditor({
  elementId,
  initialText,
  imageUrl,
  onResolve,
  onMarkDecorative,
}: {
  elementId: string;
  initialText: string;
  imageUrl?: string;
  onResolve: (elementId: string, altText: string) => void;
  onMarkDecorative: (elementId: string) => void;
}) {
  const [text, setText] = useState(initialText);

  return (
    <div>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt="Preview of the image that requires alternative text"
          width={240}
          height={180}
          style={{
            maxWidth: 240,
            maxHeight: 180,
            objectFit: "contain",
            border: "1px solid var(--line)",
            borderRadius: "var(--radius)",
            marginBottom: 10,
            display: "block",
          }}
        />
      ) : (
        <div className="alert alert--warning" style={{ fontSize: "0.875rem" }}>
          No preview is available because this image could not be extracted. It
          may be decorative, or it may be in a format the extractor cannot
          decode. If it conveys information, enter alt text. Otherwise, mark it
          decorative.
        </div>
      )}

      <label htmlFor={`alt-${elementId}`} className="option-label">
        Enter alt text for this image
      </label>
      <div className="issue-actions">
        <input
          id={`alt-${elementId}`}
          type="text"
          className="form-control"
          placeholder="Describe the image for screen reader users"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          type="button"
          className="button button-success"
          disabled={!text.trim()}
          onClick={() => {
            if (text.trim()) onResolve(elementId, text.trim());
          }}
        >
          Mark resolved
        </button>
        <button
          type="button"
          className="button button-neutral"
          onClick={() => onMarkDecorative(elementId)}
        >
          Mark as decorative
        </button>
      </div>
    </div>
  );
}

function IssuesTab({
  issues,
  elements,
  onAltTextUpdate,
  onAutoFix,
  onMarkDecorative,
}: {
  issues: WCAGIssue[];
  elements: DocumentElement[];
  onAltTextUpdate: (elementId: string, altText: string) => void;
  onAutoFix: (issueId: string) => void;
  onMarkDecorative: (elementId: string) => void;
}) {
  if (issues.length === 0) {
    return (
      <div className="alert alert--success">
        No issues found. The output is ready to export.
      </div>
    );
  }

  return (
    <div>
      {issues.map((issue) => {
        const relatedEl = elements.find((el) => el.id === issue.element_id);

        return (
          <article
            key={issue.id}
            className={`issue-card${
              issue.severity === "error" ? " issue-card--error" : issue.severity === "warning" ? " issue-card--warning" : ""
            }`}
          >
            <div className="issue-meta">
              <span className="issue-severity">{issue.severity}</span>
              <code className="issue-code">WCAG {issue.wcag_criterion}</code>
              <span>{issue.wcag_criterion_name}</span>
            </div>
            <p className="issue-message">{issue.message}</p>
            {issue.remediation && (
              <p className="issue-remediation">
                <em>Remediation: {issue.remediation}</em>
              </p>
            )}

            {issue.severity === "error" && issue.wcag_criterion === "1.3.1" && (
              <button
                type="button"
                className="button button-primary"
                onClick={() => onAutoFix(issue.id)}
              >
                Auto-fix heading level
              </button>
            )}

            {issue.severity === "error" &&
              issue.wcag_criterion === "1.1.1" &&
              relatedEl &&
              relatedEl.type === "image" && (
                <AltTextEditor
                  elementId={relatedEl.id}
                  initialText={(relatedEl as ImageElement).alt_text}
                  imageUrl={(relatedEl as ImageElement).image_url}
                  onResolve={onAltTextUpdate}
                  onMarkDecorative={onMarkDecorative}
                />
              )}
          </article>
        );
      })}
    </div>
  );
}

function ElementsTab({ elements }: { elements: DocumentElement[] }) {
  return (
    <div className="table-scroll">
      <table className="table">
        <caption className="visually-hidden">Extracted document elements</caption>
        <thead>
          <tr>
            {["ID", "Type", "Content / alt text", "Source", "Order", "Page"].map(
              (heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {elements.map((element) => {
            const content =
              element.type === "heading" || element.type === "paragraph"
                ? element.text
                : element.type === "image"
                ? element.alt_text || "Missing"
                : element.type === "table"
                ? element.caption || `Table (${element.rows.length} rows)`
                : element.type === "list"
                ? `List (${element.items.length} items)`
                : "Decorative";

            const source =
              element.type === "image" ? element.alt_text_source : undefined;

            return (
              <tr key={element.id}>
                <td className="inline-code">{element.id}</td>
                <td>
                  <span className="type-badge">
                    {element.type}
                    {element.type === "heading" ? ` (h${element.level})` : ""}
                  </span>
                </td>
                <td title={content}>{content}</td>
                <td>{source ? source.replace(/_/g, " ") : "-"}</td>
                <td>{element.reading_order}</td>
                <td>{element.page}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function JSONTab({ document }: { document: Job["document"] }) {
  return (
    <pre
      style={{
        margin: 0,
        maxHeight: 380,
        overflowY: "auto",
        lineHeight: 1.6,
        background: "var(--canvas)",
        padding: 16,
      }}
    >
      {JSON.stringify(document, null, 2)}
    </pre>
  );
}

type ReviewTab = "issues" | "elements" | "json";

export default function ReviewPanel({
  job,
  onExportReady,
}: {
  job: Job;
  onExportReady?: () => Promise<void> | void;
}) {
  const [issues, setIssues] = useState<WCAGIssue[]>(job.issues);
  const [elements, setElements] = useState<DocumentElement[]>(
    job.document?.elements ?? []
  );
  const [activeTab, setActiveTab] = useState<ReviewTab>("issues");
  const [saving, setSaving] = useState(false);
  const tabRefs = useRef<Record<ReviewTab, HTMLButtonElement | null>>({
    issues: null,
    elements: null,
    json: null,
  });
  const doc = job.document;

  function handleAltTextUpdate(elementId: string, altText: string) {
    setElements((prev) =>
      prev.map((element) =>
        element.id === elementId && element.type === "image"
          ? { ...element, alt_text: altText, alt_text_source: "human_reviewed" as const }
          : element
      )
    );
    setIssues((prev) =>
      prev.filter(
        (issue) => !(issue.element_id === elementId && issue.wcag_criterion === "1.1.1")
      )
    );
  }

  function handleMarkDecorative(elementId: string) {
    setElements((prev) =>
      prev.map((element) =>
        element.id === elementId && element.type === "image"
          ? {
              ...element,
              alt_text: "",
              alt_text_source: "human_reviewed" as const,
              is_decorative: true,
            }
          : element
      )
    );
    setIssues((prev) =>
      prev.filter(
        (issue) => !(issue.element_id === elementId && issue.wcag_criterion === "1.1.1")
      )
    );
  }

  function handleAutoFix(issueId: string) {
    const issue = issues.find((item) => item.id === issueId);
    if (!issue) return;

    if (issue.message.includes("Heading level skips")) {
      if (!issue.element_id) return;
      const match = issue.message.match(/skips from h(\d+) to h(\d+)/);
      if (match) {
        const previousLevel = Number.parseInt(match[1], 10);
        const fixedLevel = previousLevel + 1;
        setElements((prev) =>
          prev.map((element) =>
            element.id === issue.element_id && element.type === "heading"
              ? { ...element, level: fixedLevel, level_confidence: 1.0 }
              : element
          )
        );
      }
    } else if (issue.message.includes("starts with h")) {
      const firstHeading = elements.find((element) => element.type === "heading");
      const targetId = issue.element_id ?? firstHeading?.id;
      if (!targetId) return;

      setElements((prev) =>
        prev.map((element) =>
          element.id === targetId && element.type === "heading"
            ? { ...element, level: 1, level_confidence: 1.0 }
            : element
        )
      );
    }

    setIssues((prev) => prev.filter((item) => item.id !== issueId));
  }

  async function handleProceed() {
    setSaving(true);
    try {
      const res = await fetch(`/api/review/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolvedIssues: issues, elements }),
      });
      if (!res.ok) throw new Error("Failed to save review");

      const renderRes = await fetch(`/api/render/${job.id}`, {
        method: "POST",
      });
      if (!renderRes.ok) throw new Error("Failed to render HTML");

      await onExportReady?.();
    } catch {
      setSaving(false);
    } finally {
      if (job.stage === "review") setSaving(false);
    }
  }

  const errorCount = issues.filter((issue) => issue.severity === "error").length;
  const warnCount = issues.filter((issue) => issue.severity === "warning").length;

  const tabs: { key: ReviewTab; label: string }[] = [
    { key: "issues", label: `Issues (${issues.length})` },
    { key: "elements", label: `Elements (${doc?.elements.length ?? 0})` },
    { key: "json", label: "JSON" },
  ];

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const currentIndex = tabs.findIndex((tab) => tab.key === activeTab);
    let nextIndex = currentIndex;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = tabs[nextIndex].key;
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  return (
    <div>
      <h1 className="page-title">Review and correct</h1>
      <p className="lede">
        Verify generated alt text and resolve flagged accessibility issues
        before generating the final HTML.
      </p>

      <div className="stat-grid">
        {[
          {
            label: "Elements extracted",
            value: doc?.elements.length ?? 0,
          },
          {
            label: "WCAG errors",
            value: errorCount,
          },
          {
            label: "Warnings",
            value: warnCount,
          },
          {
            label: "AI alt texts",
            value:
              doc?.elements.filter(
                (element) =>
                  element.type === "image" &&
                  element.alt_text_source === "ai_generated"
              ).length ?? 0,
          },
        ].map((stat) => (
          <div key={stat.label} className="card stat-card">
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      <div role="tablist" aria-label="Review sections" className="tab-list">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            ref={(element) => {
              tabRefs.current[tab.key] = element;
            }}
            type="button"
            role="tab"
            className="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`tabpanel-${tab.key}`}
            id={`tab-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={handleTabKeyDown}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={`tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="tab-panel"
      >
        {activeTab === "issues" && doc && (
          <IssuesTab
            issues={issues}
            elements={elements}
            onAltTextUpdate={handleAltTextUpdate}
            onAutoFix={handleAutoFix}
            onMarkDecorative={handleMarkDecorative}
          />
        )}
        {activeTab === "elements" && doc && (
          <ElementsTab elements={elements} />
        )}
        {activeTab === "json" && <JSONTab document={doc} />}
      </div>

      <div className="form-actions">
        {errorCount > 0 && (
          <p role="status" className="alert alert--error" style={{ margin: 0 }}>
            {errorCount} error{errorCount !== 1 ? "s" : ""} remaining. You can
            still export, but conformance may be incomplete.
          </p>
        )}
        <div>
          <button
            type="button"
            onClick={handleProceed}
            className="button button-primary"
            disabled={saving}
          >
            {saving ? "Generating preview" : "Generate HTML"}
          </button>
        </div>
      </div>
    </div>
  );
}
