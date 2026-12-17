import type {
  DocumentModel,
  DocumentElement,
  HeadingElement,
  ParagraphElement,
  ImageElement,
  TableElement,
  ListElement,
} from "./schema";

function escapeHTML(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeHeadingLevels(elements: DocumentElement[]): Map<string, number> {
  const levels = new Map<string, number>();
  let previous = 0;

  for (const element of elements) {
    if (element.type !== "heading") continue;
    const next =
      previous === 0 ? 1 : Math.min(6, element.level > previous ? previous + 1 : element.level);
    levels.set(element.id, next);
    previous = next;
  }

  return levels;
}

function renderHeading(element: HeadingElement, levels: Map<string, number>): string {
  const level = levels.get(element.id) ?? element.level;
  const tag = `h${level}`;
  return `<${tag}>${escapeHTML(element.text)}</${tag}>`;
}

function renderParagraph(element: ParagraphElement): string {
  return `<p>${escapeHTML(element.text)}</p>`;
}

function renderImage(element: ImageElement): string {
  const src = element.image_url ?? `/api/files/${element.asset_ref}`;
  const alt = element.is_decorative ? "" : element.alt_text;
  return `<img src="${escapeHTML(src)}" alt="${escapeHTML(alt)}">`;
}

function renderTable(element: TableElement): string {
  const caption = element.caption
    ? `\n    <caption>${escapeHTML(element.caption)}</caption>`
    : "";

  const headerRows = element.headers
    .map(
      (row) =>
        `\n      <tr>${row
          .map(
            (cell) =>
              `<th scope="${cell.scope || "col"}"${cell.colspan > 1 ? ` colspan="${cell.colspan}"` : ""}${cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : ""}>${escapeHTML(cell.text)}</th>`
          )
          .join("")}</tr>`
    )
    .join("");

  const bodyRows = element.rows
    .map(
      (row) =>
        `\n      <tr>${row
          .map(
            (cell) =>
              `<${cell.is_header ? "th" : "td"}${cell.colspan > 1 ? ` colspan="${cell.colspan}"` : ""}${cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : ""}>${escapeHTML(cell.text)}</${cell.is_header ? "th" : "td"}>`
          )
          .join("")}</tr>`
    )
    .join("");

  return `<table>${caption}${headerRows ? `\n    <thead>${headerRows}\n    </thead>` : ""}${bodyRows ? `\n    <tbody>${bodyRows}\n    </tbody>` : ""}\n  </table>`;
}

function renderList(element: ListElement): string {
  const tag = element.ordered ? "ol" : "ul";
  const items = element.items.map((item) => `\n    <li>${escapeHTML(item)}</li>`).join("");
  return `<${tag}>${items}\n  </${tag}>`;
}

function renderElement(element: DocumentElement, levels: Map<string, number>): string {
  switch (element.type) {
    case "heading":
      return renderHeading(element, levels);
    case "paragraph":
      return renderParagraph(element);
    case "image":
      return renderImage(element);
    case "table":
      return renderTable(element);
    case "list":
      return renderList(element);
    case "decorative":
      return "";
    default:
      return "";
  }
}

export function renderToHTML(doc: DocumentModel): string {
  const sorted = [...doc.elements].sort((a, b) => a.reading_order - b.reading_order);
  const levels = normalizeHeadingLevels(sorted);
  const content = sorted.map((element) => renderElement(element, levels)).filter(Boolean).join("\n\n");
  const firstHeading = sorted.find((element) => element.type === "heading");
  const hasLevelOne = firstHeading?.type === "heading" && firstHeading.level === 1;
  const titleHeading = hasLevelOne ? "" : `<h1>${escapeHTML(doc.title)}</h1>\n\n`;

  return `<!DOCTYPE html>
<html lang="${escapeHTML(doc.language || "en")}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHTML(doc.title)}</title>
  <style>
    body {
      font-family: system-ui, sans-serif;
      line-height: 1.5;
      margin: 2rem auto;
      max-width: 70ch;
      padding: 0 1rem;
    }

    img {
      display: block;
      height: auto;
      max-width: 100%;
    }
  </style>
</head>
<body>
${titleHeading}${content}
</body>
</html>`;
}
