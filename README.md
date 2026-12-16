# PDF Accessibility Converter

UCSD-branded web tool for converting PDF documents to WCAG 2.1 AA conformant HTML pages.

## Tech stack

- **Framework**: Next.js 14 (App Router, TypeScript)
- **PDF parsing**: Python serverless function (pdfplumber)
- **AI alt text**: Vercel AI Gateway (provider-agnostic, supports Claude, GPT, Gemini, Grok, and more)
- **Storage**: Vercel Blob (PDFs + rendered HTML)
- **Job state**: Upstash Redis
- **Styling**: UCSD brand tokens (navy #182B49, blue #00629B, yellow #FFCD00)
- **Fonts**: Teko + Roboto (Google Fonts)

## Quick start

    cp .env.local.example .env.local
    # fill in all env vars

    npm install
    pip install -r requirements.txt
    npm run dev

## Deploying to Vercel

1. Push to GitHub
2. Import the project in the Vercel dashboard
3. Add environment variables from .env.local.example
4. Connect a Vercel Blob store and Upstash Redis integration
5. Deploy

## Pipeline

    Upload → Parse (Python) → Enrich (Claude Vision) → Review UI → Render HTML → Export ZIP

## WCAG 2.1 AA features

- Skip navigation link (2.4.1)
- Semantic HTML5 elements: headings, tables, lists (1.3.1)
- Reading order resolved from PDF layout (1.3.2)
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
        enrich/[jobId]/     AI alt text via Claude Vision
        review/[jobId]/     Save human corrections
        render/[jobId]/     JSON to HTML to Vercel Blob
        export/[jobId]/     Stream ZIP download

    api/parse/[jobId]/      Python serverless function (pdfplumber)

    components/
      layout/               UCSDHeader, UCSDNav, UCSDFooter
      pipeline/             ProgressStepper, UploadZone, ProcessingPanel, ExportPanel
      review/               ReviewPanel (Issues / Elements / JSON tabs)

    lib/
      schema.ts             Zod schemas and TypeScript types
      job-store.ts          Upstash Redis helpers
      html-renderer.ts      Document JSON to accessible HTML
