# PDF Accessibility Converter

UCSD-branded web tool for converting PDF content into semantic, portable HTML. It
automates common accessibility checks and human review; the result still benefits
from a final manual accessibility review.

## Before and after

Real documents converted by the tool. The original PDF is on the left; the
accessible HTML output is on the right.

### Acknowledgment of Notice of Privacy Practices

| Before (PDF) | After (HTML) |
| --- | --- |
| <img src="docs/screenshots/before-privacy-acknowledgment.jpg" alt="Before: the original Acknowledgment of Notice of Privacy Practices form as a PDF" width="400" /> | <img src="docs/screenshots/after-privacy-acknowledgment.jpg" alt="After: the same acknowledgment form rebuilt as accessible semantic HTML" width="400" /> |

### Community Guidelines

| Before (PDF) | After (HTML) |
| --- | --- |
| <img src="docs/screenshots/before-community-guidelines.jpg" alt="Before: the original UC San Diego Student Health and Well-Being Community Guidelines PDF" width="400" /> | <img src="docs/screenshots/after-community-guidelines.jpg" alt="After: the same Community Guidelines rebuilt as accessible semantic HTML" width="400" /> |

### School of Arts and Humanities

| Before (PDF) | After (HTML) |
| --- | --- |
| <img src="docs/screenshots/before-arts-humanities.jpg" alt="Before: the original School of Arts and Humanities flyer as a PDF" width="400" /> | <img src="docs/screenshots/after-arts-humanities.jpg" alt="After: the same School of Arts and Humanities page rebuilt as accessible semantic HTML" width="400" /> |

## Tech stack

- **Framework**: Next.js 16 (App Router, TypeScript)
- **PDF parsing**: pdf.js in a Node.js route
- **AI alt text**: Vercel AI Gateway (provider-agnostic, supports Claude, GPT, Gemini, Grok, and more)
- **Storage**: Vercel Blob (PDFs + rendered HTML)
- **Job state**: Upstash Redis
- **Styling**: UCSD brand tokens (navy #182B49, blue #00629B, yellow #FFCD00)
- **Fonts**: UCSD Decorator 5 styles for the app UI; exported HTML uses portable browser fonts

## Quick start

    cp .env.local.example .env.local
    # fill in all env vars

    npm install
    npm run dev

## Deploying to Vercel

1. Push to GitHub
2. Import the project in the Vercel dashboard
3. Add environment variables from .env.local.example
4. Connect a Vercel Blob store and Upstash Redis integration
5. Deploy

## Pipeline

    Upload → Parse (pdf.js) → Enrich (AI alt text) → Review UI → Render HTML → Export ZIP

The parser focuses on content rather than pixel-perfect layout. It reconstructs
paragraphs, detects headings and lists, and inserts extracted images in reading order.

## WCAG 2.1 AA features

- Skip navigation link (2.4.1)
- Semantic HTML5 elements: headings, tables, lists (1.3.1)
- Reading order from PDF text and image position (1.3.2)
- AI-generated alt text for all images (1.1.1)
- Decorative images marked with empty alt + role="presentation"
- Colour contrast 4.5:1 for all text (1.4.3)
- lang attribute from PDF metadata (3.1.1)
- axe-core audit report included in export

## Project structure

    app/                    Next.js App Router pages + API routes
      page.tsx              Upload step (home)
      job/[jobId]/page.tsx  Pipeline progress + review + export
      api/
        upload/             Receive PDF, Vercel Blob, create job
        status/[jobId]/     Poll or SSE stream job state
        enrich/[jobId]/     AI-generated alt text
        review/[jobId]/     Save human corrections
        render/[jobId]/     JSON to HTML to Vercel Blob
        export/[jobId]/     Stream ZIP download

    app/api/parse/[jobId]/  PDF text, image, and reading-order extraction

    components/
      layout/               UCSDHeader, UCSDNav, UCSDFooter
      pipeline/             ProgressStepper, UploadZone, ProcessingPanel, ExportPanel
      review/               ReviewPanel (Issues / Elements / JSON tabs)

    lib/
      schema.ts             Zod schemas and TypeScript types
      job-store.ts          Upstash Redis helpers
      html-renderer.ts      Document JSON to accessible HTML
