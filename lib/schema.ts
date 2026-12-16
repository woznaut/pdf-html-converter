import { z } from "zod";

// ─── Bounding box ─────────────────────────────────────────────────────────────
export const BBoxSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
});

// ─── Individual element types ─────────────────────────────────────────────────

export const HeadingElementSchema = z.object({
  id: z.string(),
  type: z.literal("heading"),
  level: z.number().int().min(1).max(6),
  level_confidence: z.number().min(0).max(1),
  text: z.string(),
  reading_order: z.number().int(),
  page: z.number().int(),
  bbox: BBoxSchema.optional(),
});

export const ParagraphElementSchema = z.object({
  id: z.string(),
  type: z.literal("paragraph"),
  text: z.string(),
  reading_order: z.number().int(),
  page: z.number().int(),
  bbox: BBoxSchema.optional(),
});

export const ImageElementSchema = z.object({
  id: z.string(),
  type: z.literal("image"),
  asset_ref: z.string(),          // key in Vercel Blob
  image_url: z.string().optional(), // accessible URL for review preview
  alt_text: z.string(),
  alt_text_source: z.enum([
    "ai_generated",
    "human_reviewed",
    "from_pdf",
    "missing",
  ]),
  alt_text_confidence: z.number().min(0).max(1).optional(),
  is_decorative: z.boolean().nullable(),
  reading_order: z.number().int(),
  page: z.number().int(),
  bbox: BBoxSchema.optional(),
});

export const TableCellSchema = z.object({
  text: z.string(),
  is_header: z.boolean(),
  scope: z.enum(["col", "row", "colgroup", "rowgroup", ""]).optional(),
  colspan: z.number().int().default(1),
  rowspan: z.number().int().default(1),
});

export const TableElementSchema = z.object({
  id: z.string(),
  type: z.literal("table"),
  caption: z.string().optional(),
  headers: z.array(z.array(TableCellSchema)),  // array of header rows
  rows: z.array(z.array(TableCellSchema)),
  reading_order: z.number().int(),
  page: z.number().int(),
  bbox: BBoxSchema.optional(),
});

export const ListElementSchema = z.object({
  id: z.string(),
  type: z.literal("list"),
  ordered: z.boolean(),
  items: z.array(z.string()),
  reading_order: z.number().int(),
  page: z.number().int(),
  bbox: BBoxSchema.optional(),
});

export const DecorativeElementSchema = z.object({
  id: z.string(),
  type: z.literal("decorative"),
  asset_ref: z.string().optional(),
  reading_order: z.number().int(),
  page: z.number().int(),
});

export const DocumentElementSchema = z.discriminatedUnion("type", [
  HeadingElementSchema,
  ParagraphElementSchema,
  ImageElementSchema,
  TableElementSchema,
  ListElementSchema,
  DecorativeElementSchema,
]);

// ─── Document model ───────────────────────────────────────────────────────────

export const DocumentSchema = z.object({
  id: z.string(),               // jobId
  title: z.string(),
  language: z.string().default("en"),
  pages: z.number().int(),
  elements: z.array(DocumentElementSchema),
  created_at: z.string().datetime(),
  source_blob_url: z.string().url(),
});

// ─── Job status ───────────────────────────────────────────────────────────────

export const PipelineStageSchema = z.enum([
  "queued",
  "parsing",
  "classifying",
  "ordering",
  "enriching",
  "auditing",
  "review",
  "rendering",
  "done",
  "error",
]);

export const WCAGIssueSchema = z.object({
  id: z.string(),
  severity: z.enum(["error", "warning", "info"]),
  wcag_criterion: z.string(),    // e.g. "1.1.1"
  wcag_criterion_name: z.string(),
  element_id: z.string().optional(),
  message: z.string(),
  remediation: z.string().optional(),
});

export const JobSchema = z.object({
  id: z.string(),
  stage: PipelineStageSchema,
  progress: z.number().min(0).max(100),
  log: z.array(z.string()),
  document: DocumentSchema.optional(),
  issues: z.array(WCAGIssueSchema).default([]),
  output_blob_url: z.string().url().optional(),
  error: z.string().optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

// ─── Exported types ───────────────────────────────────────────────────────────

export type BBox = z.infer<typeof BBoxSchema>;
export type DocumentElement = z.infer<typeof DocumentElementSchema>;
export type HeadingElement = z.infer<typeof HeadingElementSchema>;
export type ParagraphElement = z.infer<typeof ParagraphElementSchema>;
export type ImageElement = z.infer<typeof ImageElementSchema>;
export type TableElement = z.infer<typeof TableElementSchema>;
export type ListElement = z.infer<typeof ListElementSchema>;
export type DocumentModel = z.infer<typeof DocumentSchema>;
export type Job = z.infer<typeof JobSchema>;
export type WCAGIssue = z.infer<typeof WCAGIssueSchema>;
export type PipelineStage = z.infer<typeof PipelineStageSchema>;
