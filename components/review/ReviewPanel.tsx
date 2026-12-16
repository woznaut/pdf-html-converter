"use client";

import { useState } from "react";
import type { Job, DocumentElement, WCAGIssue, ImageElement } from "@/lib/schema";

// ─── Severity styles ──────────────────────────────────────────────────────────
const SEV = {
  error:   { color: "#C0392B", bg: "#FDEDEC", border: "#C0392B44" },
  warning: { color: "#C69214", bg: "#FEF9EC", border: "#C6921444" },
  info:    { color: "#00629B", bg: "#EBF4FB", border: "#00629B44" },
};

// ─── Sub-components ───────────────────────────────────────────────────────────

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
    <div style={{ marginTop: 12 }}>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          style={{
            maxWidth: 240,
            maxHeight: 180,
            objectFit: "contain",
            border: "1px solid #E5E5E5",
            borderRadius: 4,
            marginBottom: 10,
            display: "block",
          }}
        />
      ) : (
        <div
          style={{
            background: "#F5F0E6",
            border: "1px solid #e0d9cc",
            borderLeft: "3px solid #C69214",
            borderRadius: 4,
            padding: "10px 14px",
            marginBottom: 10,
            fontFamily: "'Roboto', sans-serif",
            fontSize: 12,
            color: "#767676",
            lineHeight: 1.5,
          }}
        >
          No preview available — this image could not be extracted from the
          PDF. It may be decorative (a border, background, or divider), or
          it may use a format the extractor could not decode. If it conveys
          information, write alt text below. Otherwise, mark it decorative.
        </div>
      )}
      <label
        htmlFor={`alt-${elementId}`}
        style={{
          fontFamily: "'Roboto', sans-serif",
          fontSize: 12,
          fontWeight: 700,
          color: "#182B49",
          display: "block",
          marginBottom: 6,
        }}
      >
        Enter alt text for this image:
      </label>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          id={`alt-${elementId}`}
          type="text"
          placeholder="Describe the image for screen reader users…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{
            flex: 1,
            padding: "8px 12px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 13,
            border: "1px solid #767676",
            borderRadius: 4,
          }}
        />
        <button
          disabled={!text.trim()}
          style={{
            background: text.trim() ? "#6E963B" : "#E5E5E5",
            color: text.trim() ? "#FFFFFF" : "#767676",
            border: "none",
            borderRadius: 4,
            padding: "8px 14px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 13,
            fontWeight: 700,
            cursor: text.trim() ? "pointer" : "not-allowed",
            whiteSpace: "nowrap",
          }}
          onClick={() => {
            if (text.trim()) onResolve(elementId, text.trim());
          }}
        >
          Mark resolved
        </button>
        <button
          style={{
            background: "none",
            border: "1px solid #767676",
            borderRadius: 4,
            padding: "8px 14px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 13,
            color: "#767676",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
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
      <p
        style={{
          fontFamily: "'Roboto', sans-serif",
          color: "#6E963B",
          textAlign: "center",
          padding: "24px 0",
          fontWeight: 700,
        }}
      >
        ✓ No issues found — ready to export
      </p>
    );
  }

  return (
    <div>
      {issues.map((issue) => {
        const s = SEV[issue.severity];
        const relatedEl = elements.find((e) => e.id === issue.element_id);

        return (
          <div
            key={issue.id}
            style={{
              background: s.bg,
              border: `1px solid ${s.border}`,
              borderLeft: `4px solid ${s.color}`,
              borderRadius: 6,
              padding: 16,
              marginBottom: 14,
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}
            >
              <span
                style={{
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 11,
                  fontWeight: 700,
                  color: s.color,
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                }}
              >
                {issue.severity}
              </span>
              <code
                style={{
                  fontFamily: "monospace",
                  fontSize: 12,
                  color: "#767676",
                  background: "#00000010",
                  padding: "1px 6px",
                  borderRadius: 3,
                }}
              >
                WCAG {issue.wcag_criterion}
              </code>
              <span
                style={{
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 12,
                  color: "#767676",
                }}
              >
                {issue.wcag_criterion_name}
              </span>
            </div>
            <p
              style={{
                fontFamily: "'Roboto', sans-serif",
                fontSize: 14,
                color: "#212121",
                margin: "0 0 8px",
              }}
            >
              {issue.message}
            </p>
            {issue.remediation && (
              <p
                style={{
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 12,
                  color: "#767676",
                  margin: "0 0 12px",
                }}
              >
                <em>Remediation: {issue.remediation}</em>
              </p>
            )}

            {/* Auto-fix button for heading level issues */}
            {issue.severity === "error" && issue.wcag_criterion === "1.3.1" && (
              <button
                onClick={() => onAutoFix(issue.id)}
                style={{
                  background: "#00629B",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: 4,
                  padding: "8px 16px",
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Auto-fix heading level
              </button>
            )}

            {/* Inline alt text editor for missing alt text issues */}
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
          </div>
        );
      })}
    </div>
  );
}

function ElementsTab({ elements }: { elements: DocumentElement[] }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontFamily: "'Roboto', sans-serif",
          fontSize: 13,
        }}
      >
        <thead>
          <tr style={{ background: "#182B49" }}>
            {["ID", "Type", "Content / Alt Text", "Source", "Order", "Page"].map(
              (h) => (
                <th
                  key={h}
                  scope="col"
                  style={{
                    color: "#FFFFFF",
                    padding: "10px 12px",
                    textAlign: "left",
                    fontWeight: 600,
                    fontSize: 12,
                    whiteSpace: "nowrap",
                  }}
                >
                  {h}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {elements.map((el, i) => {
            const content =
              el.type === "heading" || el.type === "paragraph"
                ? el.text
                : el.type === "image"
                ? el.alt_text || "⚠ Missing"
                : el.type === "table"
                ? el.caption || `Table (${el.rows.length} rows)`
                : el.type === "list"
                ? `List (${el.items.length} items)`
                : "Decorative";

            const source =
              el.type === "image" ? el.alt_text_source : undefined;

            const typeColors: Record<string, { bg: string; color: string }> = {
              heading:    { bg: "#EBF4FB", color: "#00629B" },
              image:      { bg: "#FEF9EC", color: "#C69214" },
              table:      { bg: "#F0F8EC", color: "#6E963B" },
              list:       { bg: "#F5F0E6", color: "#182B49" },
              paragraph:  { bg: "#F8F8F8", color: "#767676" },
              decorative: { bg: "#F8F8F8", color: "#767676" },
            };
            const tc = typeColors[el.type] ?? { bg: "#F8F8F8", color: "#767676" };

            return (
              <tr
                key={el.id}
                style={{
                  background: i % 2 === 0 ? "#FFFFFF" : "#F8F8F8",
                  borderBottom: "1px solid #E5E5E5",
                }}
              >
                <td
                  style={{
                    padding: "9px 12px",
                    fontFamily: "monospace",
                    fontSize: 12,
                    color: "#00629B",
                  }}
                >
                  {el.id}
                </td>
                <td style={{ padding: "9px 12px" }}>
                  <span
                    style={{
                      background: tc.bg,
                      color: tc.color,
                      padding: "2px 8px",
                      borderRadius: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    {el.type}
                    {el.type === "heading" ? ` (h${el.level})` : ""}
                  </span>
                </td>
                <td
                  style={{
                    padding: "9px 12px",
                    maxWidth: 260,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    color:
                      el.type === "image" && !el.alt_text
                        ? "#C0392B"
                        : "#212121",
                  }}
                  title={content}
                >
                  {content}
                </td>
                <td
                  style={{
                    padding: "9px 12px",
                    fontSize: 12,
                    color:
                      source === "ai_generated"
                        ? "#00629B"
                        : source === "missing"
                        ? "#C0392B"
                        : source === "human_reviewed"
                        ? "#6E963B"
                        : "#767676",
                  }}
                >
                  {source ? source.replace(/_/g, " ") : "—"}
                </td>
                <td style={{ padding: "9px 12px", color: "#767676" }}>
                  {el.reading_order}
                </td>
                <td style={{ padding: "9px 12px", color: "#767676" }}>
                  {el.page}
                </td>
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
        fontFamily: "monospace",
        fontSize: 12,
        color: "#212121",
        margin: 0,
        maxHeight: 380,
        overflowY: "auto",
        lineHeight: 1.6,
        background: "#FAFAFA",
        padding: 16,
      }}
    >
      {JSON.stringify(document, null, 2)}
    </pre>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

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
  const [activeTab, setActiveTab] = useState<"issues" | "elements" | "json">(
    "issues"
  );
  const [saving, setSaving] = useState(false);
  const doc = job.document;

  function handleAltTextUpdate(elementId: string, altText: string) {
    setElements((prev) =>
      prev.map((el) =>
        el.id === elementId && el.type === "image"
          ? { ...el, alt_text: altText, alt_text_source: "human_reviewed" as const }
          : el
      )
    );
    setIssues((prev) =>
      prev.filter(
        (i) =>
          !(i.element_id === elementId && i.wcag_criterion === "1.1.1")
      )
    );
  }

  function handleMarkDecorative(elementId: string) {
    setElements((prev) =>
      prev.map((el) =>
        el.id === elementId && el.type === "image"
          ? {
              ...el,
              alt_text: "",
              alt_text_source: "human_reviewed" as const,
              is_decorative: true,
            }
          : el
      )
    );
    setIssues((prev) =>
      prev.filter(
        (i) => !(i.element_id === elementId && i.wcag_criterion === "1.1.1")
      )
    );
  }

  function handleAutoFix(issueId: string) {
    const issue = issues.find((i) => i.id === issueId);
    if (!issue || !issue.element_id) return;

    if (issue.message.includes("Heading level skips")) {
      // Parse "skips from hX to hY" from the message
      const match = issue.message.match(/skips from h(\d+) to h(\d+)/);
      if (match) {
        const prevLevel = parseInt(match[1], 10);
        const fixedLevel = prevLevel + 1;
        setElements((prev) =>
          prev.map((el) =>
            el.id === issue.element_id && el.type === "heading"
              ? { ...el, level: fixedLevel, level_confidence: 1.0 }
              : el
          )
        );
      }
    } else if (issue.message.includes("starts with h")) {
      setElements((prev) =>
        prev.map((el) =>
          el.id === issue.element_id && el.type === "heading"
            ? { ...el, level: 1, level_confidence: 1.0 }
            : el
        )
      );
    }

    setIssues((prev) => prev.filter((i) => i.id !== issueId));
  }

  async function handleProceed() {
    setSaving(true);
    try {
      // Save corrections first
      const res = await fetch(`/api/review/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolvedIssues: issues, elements }),
      });
      if (!res.ok) throw new Error("Failed to save review");

      // Trigger rendering (page will update when stage changes to done)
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

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warnCount = issues.filter((i) => i.severity === "warning").length;

  const tabs: { key: "issues" | "elements" | "json"; label: string }[] = [
    { key: "issues",   label: `Issues (${issues.length})` },
    { key: "elements", label: `Elements (${doc?.elements.length ?? 0})` },
    { key: "json",     label: "JSON" },
  ];

  return (
    <div style={{ maxWidth: 820, margin: "0 auto" }}>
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
        REVIEW &amp; CORRECT
      </h1>
      <p
        style={{
          fontFamily: "'Roboto', sans-serif",
          color: "#767676",
          marginBottom: 24,
          fontSize: 14,
        }}
      >
        Verify AI-generated alt text and resolve flagged accessibility issues
        before generating the final HTML.
      </p>

      {/* Summary badges */}
      <div
        style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}
      >
        {[
          {
            label: "Elements extracted",
            value: doc?.elements.length ?? 0,
            color: "#182B49",
          },
          {
            label: "WCAG errors",
            value: errorCount,
            color: errorCount > 0 ? "#C0392B" : "#6E963B",
          },
          {
            label: "Warnings",
            value: warnCount,
            color: warnCount > 0 ? "#C69214" : "#6E963B",
          },
          {
            label: "AI alt texts",
            value:
              doc?.elements.filter(
                (e) =>
                  e.type === "image" && e.alt_text_source === "ai_generated"
              ).length ?? 0,
            color: "#00629B",
          },
        ].map((badge) => (
          <div
            key={badge.label}
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E5E5",
              borderTop: `4px solid ${badge.color}`,
              borderRadius: 6,
              padding: "12px 16px",
              textAlign: "center",
              flex: "1 0 110px",
            }}
          >
            <div
              style={{
                fontFamily: "'Teko', sans-serif",
                fontSize: 30,
                fontWeight: 700,
                color: badge.color,
              }}
            >
              {badge.value}
            </div>
            <div
              style={{
                fontFamily: "'Roboto', sans-serif",
                fontSize: 11,
                color: "#767676",
                textTransform: "uppercase",
                letterSpacing: 0.3,
              }}
            >
              {badge.label}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Review sections"
        style={{ display: "flex", borderBottom: "2px solid #E5E5E5" }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`tabpanel-${tab.key}`}
            id={`tab-${tab.key}`}
            onClick={() => setActiveTab(tab.key)}
            style={{
              background: "none",
              border: "none",
              padding: "11px 20px",
              fontFamily: "'Roboto', sans-serif",
              fontSize: 13,
              fontWeight: activeTab === tab.key ? 700 : 400,
              color: activeTab === tab.key ? "#182B49" : "#767676",
              borderBottom:
                activeTab === tab.key
                  ? "3px solid #00629B"
                  : "3px solid transparent",
              cursor: "pointer",
              marginBottom: -2,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={`tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        style={{
          background: "#FFFFFF",
          border: "1px solid #E5E5E5",
          borderTop: "none",
          borderRadius: "0 0 8px 8px",
          padding: 20,
          marginBottom: 24,
        }}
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

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        {errorCount > 0 && (
          <p
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 13,
              color: "#C0392B",
              margin: 0,
            }}
            role="status"
          >
            ⚠ {errorCount} error{errorCount !== 1 ? "s" : ""} remaining — you
            can still export but conformance may be incomplete.
          </p>
        )}
        <div style={{ marginLeft: "auto" }}>
          <button
            onClick={handleProceed}
            disabled={saving}
            style={{
              background: "#00629B",
              color: "#FFFFFF",
              border: "none",
              borderRadius: 4,
              padding: "13px 36px",
              fontFamily: "'Roboto', sans-serif",
              fontSize: 15,
              fontWeight: 700,
              cursor: saving ? "wait" : "pointer",
            }}
          >
            {saving ? "Generating preview…" : "Generate HTML →"}
          </button>
        </div>
      </div>
    </div>
  );
}
