"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function UploadZone() {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState({
    aiAltText: true,
    inferHeadings: true,
    wcagAudit: true,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const handleFile = useCallback((selectedFile: File | null) => {
    setError(null);
    if (!selectedFile) return;
    if (selectedFile.type !== "application/pdf") {
      setError("Only PDF files are supported.");
      return;
    }
    if (selectedFile.size > 50 * 1024 * 1024) {
      setError("The file must be 50 MB or less.");
      return;
    }
    setFile(selectedFile);
  }, []);

  const describedBy = ["upload-help", error ? "upload-error" : null]
    .filter(Boolean)
    .join(" ");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("options", JSON.stringify(options));

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error ?? "Upload failed");
      }

      const { jobId } = await res.json();
      router.push(`/job/${jobId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="page-title">PDF Accessibility Converter</h1>
      <p className="lede">
        Upload a PDF to extract its text, structure, and images. The result is
        a semantic HTML page designed to support WCAG 2.1 AA, with an
        accessibility review before export.
      </p>

      {error && (
        <div id="upload-error" role="alert" className="alert alert--error">
          {error}
        </div>
      )}

      <section
        className="dropzone"
        data-dragover={dragOver}
        data-selected={Boolean(file)}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          handleFile(event.dataTransfer.files[0] ?? null);
        }}
      >
        <input
          ref={inputRef}
          id="pdf-file"
          type="file"
          accept="application/pdf"
          className="file-input"
          aria-describedby={describedBy}
          onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
        />
        <label htmlFor="pdf-file" className="file-label">
          Choose a PDF file
        </label>
        <h2 className="dropzone-title">Drag and drop a PDF into this box</h2>
        <p id="upload-help" className="dropzone-help">
          PDF files up to 50 MB are supported.
        </p>

        {file && (
          <p className="selected-file">
            <span className="selected-file-name">
              {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </span>{" "}
            <button
              type="button"
              className="button-link"
              onClick={(event) => {
                event.preventDefault();
                setFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
            >
              Remove selected file
            </button>
          </p>
        )}
      </section>

      <fieldset className="option-group">
        <legend className="option-legend">Processing options</legend>
        {(
          [
            {
              key: "aiAltText" as const,
              label: "Generate alt text for images",
              hint: "Uses vision AI for images that lack existing alt text.",
            },
            {
              key: "inferHeadings" as const,
              label: "Infer heading hierarchy from text size",
              hint: "Assigns h1 through h6 levels from document formatting.",
            },
            {
              key: "wcagAudit" as const,
              label: "Run automated WCAG 2.1 AA checks",
              hint: "Uses axe-core to surface issues before export.",
            },
          ] as const
        ).map(({ key, label, hint }) => (
          <label key={key} className="option-item">
            <input
              type="checkbox"
              className="option-input"
              checked={options[key]}
              onChange={(event) =>
                setOptions((prev) => ({ ...prev, [key]: event.target.checked }))
              }
            />
            <span>
              <span className="option-label">{label}</span>
              <span className="option-help">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="form-actions form-actions--end">
        <button
          type="submit"
          className="button button-primary"
          disabled={!file || uploading}
          aria-busy={uploading}
        >
          {uploading ? (
            <>
              Uploading
              <span className="upload-dots" aria-hidden="true">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
              <span className="visually-hidden">Please wait.</span>
            </>
          ) : (
            "Begin conversion"
          )}
        </button>
      </div>
    </form>
  );
}
