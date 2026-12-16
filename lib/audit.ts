/**
 * lib/audit.ts
 *
 * Static WCAG 2.1 AA audit on document elements.
 * Shared between the parse route (no-AI path) and the enrich route.
 */

import type {
  WCAGIssue,
  HeadingElement,
  ImageElement,
} from "./schema";

export function auditDocument(elements: DocumentElementLike[]): WCAGIssue[] {
  const issues: WCAGIssue[] = [];
  let issueCounter = 0;
  const nextIssueId = () => `iss_${String(++issueCounter).padStart(3, "0")}`;

  let lastHeadingLevel = 0;
  let firstHeadingFound = false;

  for (const el of elements) {
    if (el.type === "image") {
      const img = el as ImageElement;
      if (img.is_decorative) continue;
      if (!img.alt_text) {
        issues.push({
          id: nextIssueId(),
          severity: "error",
          wcag_criterion: "1.1.1",
          wcag_criterion_name: "Non-text Content",
          element_id: img.id,
          message: `Image on page ${img.page} is missing alt text.`,
          remediation:
            "Provide descriptive alt text, or mark the image as decorative.",
        });
      }
    }

    if (el.type === "heading") {
      const h = el as HeadingElement;
      if (!firstHeadingFound) {
        firstHeadingFound = true;
        if (h.level !== 1) {
          issues.unshift({
            id: nextIssueId(),
            severity: "error",
            wcag_criterion: "1.3.1",
            wcag_criterion_name: "Info and Relationships",
            message: `Document starts with h${h.level} instead of h1.`,
            remediation: "Ensure the first heading is an h1 for proper document outline.",
          });
        }
      } else if (lastHeadingLevel > 0 && h.level > lastHeadingLevel + 1) {
        issues.push({
          id: nextIssueId(),
          severity: "error",
          wcag_criterion: "1.3.1",
          wcag_criterion_name: "Info and Relationships",
          element_id: h.id,
          message: `Heading level skips from h${lastHeadingLevel} to h${h.level}: "${h.text.slice(0, 60)}"`,
          remediation: `Use h${lastHeadingLevel + 1} instead, or adjust surrounding headings.`,
        });
      }
      lastHeadingLevel = h.level;
    }

    if (el.type === "heading" && (el as HeadingElement).level >= 4) {
      const h = el as HeadingElement;
      if (h.level_confidence < 0.7) {
        issues.push({
          id: nextIssueId(),
          severity: "warning",
          wcag_criterion: "2.4.6",
          wcag_criterion_name: "Headings and Labels",
          element_id: h.id,
          message: `Low confidence heading (h${h.level}, ${Math.round(h.level_confidence * 100)}%): "${h.text.slice(0, 60)}"`,
          remediation: "Verify this text is actually a heading, not emphasised body text.",
        });
      }
    }
  }

  return issues;
}

// Minimal structural type to avoid circular imports with schema
interface DocumentElementLike {
  type: string;
  id: string;
  page: number;
  [key: string]: unknown;
}
