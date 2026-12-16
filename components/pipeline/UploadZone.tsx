"use client";

import { useState, useRef, useCallback } from "react";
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

  const handleFile = useCallback((f: File | null) => {
    setError(null);
    if (!f) return;
    if (f.type !== "application/pdf") {
      setError("Only PDF files are supported.");
      return;
    }
    if (f.size > 50 * 1024 * 1024) {
      setError("File size must be 50 MB or less.");
      return;
    }
    setFile(f);
  }, []);

  async function handleSubmit() {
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
    <div style={{ maxWidth: 660, margin: "0 auto" }}>
      {/* Page title */}
      <h1
        style={{
          fontFamily: "'Teko', sans-serif",
          fontSize: 36,
          fontWeight: 700,
          color: "#182B49",
          letterSpacing: 0.5,
          marginBottom: 8,
        }}
      >
        PDF ACCESSIBILITY CONVERTER
      </h1>
      <p
        style={{
          fontFamily: "'Roboto', sans-serif",
          color: "#767676",
          marginBottom: 28,
          fontSize: 15,
          lineHeight: 1.6,
        }}
      >
        Upload a PDF to extract its layout, text, and images — then produce a
        WCAG&nbsp;2.1&nbsp;AA conformant web page ready for publishing.
      </p>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Drop zone — drag and drop a PDF here, or press Enter to browse files"
        aria-describedby={error ? "upload-error" : undefined}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files[0] ?? null);
        }}
        style={{
          border: `2px dashed ${
            dragOver ? "#00629B" : file ? "#6E963B" : "#aaa"
          }`,
          borderRadius: 8,
          padding: "52px 24px",
          textAlign: "center",
          cursor: "pointer",
          background: dragOver ? "#EBF4FB" : file ? "#F0F8EC" : "#FAFAFA",
          transition: "all 0.2s",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          aria-hidden="true"
          tabIndex={-1}
          style={{ display: "none" }}
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />

        {file ? (
          <>
            <div style={{ fontSize: 44, marginBottom: 10 }} aria-hidden="true">
              📄
            </div>
            <div
              style={{
                fontFamily: "'Roboto', sans-serif",
                fontWeight: 700,
                color: "#6E963B",
                fontSize: 16,
              }}
            >
              {file.name}
            </div>
            <div
              style={{
                color: "#767676",
                fontSize: 13,
                marginTop: 6,
              }}
            >
              {(file.size / 1024).toFixed(1)} KB&nbsp;·&nbsp;
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                }}
                aria-label="Remove selected file"
                style={{
                  background: "none",
                  border: "none",
                  color: "#00629B",
                  cursor: "pointer",
                  fontSize: 13,
                  textDecoration: "underline",
                  padding: 0,
                }}
              >
                Remove
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 44, marginBottom: 14 }} aria-hidden="true">
              📎
            </div>
            <div
              style={{
                fontFamily: "'Roboto', sans-serif",
                fontSize: 17,
                color: "#212121",
                fontWeight: 500,
              }}
            >
              Drag &amp; drop your PDF here
            </div>
            <div style={{ color: "#767676", fontSize: 14, marginTop: 6 }}>
              or press <kbd style={{ background: "#e5e5e5", padding: "2px 6px", borderRadius: 3, fontSize: 12 }}>Enter</kbd> to browse
            </div>
            <div style={{ color: "#767676", fontSize: 12, marginTop: 12 }}>
              Maximum file size: 50 MB
            </div>
          </>
        )}
      </div>

      {/* Error */}
      {error && (
        <div
          id="upload-error"
          role="alert"
          style={{
            background: "#FDEDEC",
            border: "1px solid #C0392B44",
            borderLeft: "4px solid #C0392B",
            borderRadius: 6,
            padding: "12px 16px",
            marginTop: 16,
            fontFamily: "'Roboto', sans-serif",
            fontSize: 14,
            color: "#C0392B",
          }}
        >
          {error}
        </div>
      )}

      {/* Options */}
      <fieldset
        style={{
          marginTop: 24,
          padding: 20,
          background: "#F5F0E6",
          borderRadius: 8,
          border: "1px solid #e0d9cc",
        }}
      >
        <legend
          style={{
            fontFamily: "'Roboto', sans-serif",
            fontSize: 13,
            fontWeight: 700,
            color: "#182B49",
            textTransform: "uppercase",
            letterSpacing: 0.5,
            padding: "0 4px",
          }}
        >
          Processing Options
        </legend>

        {(
          [
            {
              key: "aiAltText" as const,
              label: "AI-generate alt text for images",
              hint: "Uses Claude Vision API — recommended for all images lacking existing alt text",
            },
            {
              key: "inferHeadings" as const,
              label: "Infer heading hierarchy from font size",
              hint: "Analyses font weight and size to assign h1–h6 levels",
            },
            {
              key: "wcagAudit" as const,
              label: "Run automated WCAG 2.1 AA audit on output",
              hint: "Uses axe-core to surface remaining issues before export",
            },
          ] as const
        ).map(({ key, label, hint }) => (
          <label
            key={key}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              marginBottom: 14,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={options[key]}
              onChange={(e) =>
                setOptions((prev) => ({ ...prev, [key]: e.target.checked }))
              }
              style={{ accentColor: "#00629B", width: 16, height: 16, marginTop: 2, flexShrink: 0 }}
            />
            <span>
              <span
                style={{
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 14,
                  color: "#212121",
                  display: "block",
                }}
              >
                {label}
              </span>
              <span
                style={{
                  fontFamily: "'Roboto', sans-serif",
                  fontSize: 12,
                  color: "#767676",
                  marginTop: 2,
                  display: "block",
                }}
              >
                {hint}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      {/* Submit */}
      <div style={{ marginTop: 28, textAlign: "right" }}>
        <button
          onClick={handleSubmit}
          disabled={!file || uploading}
          aria-disabled={!file || uploading}
          style={{
            background: file && !uploading ? "#00629B" : "#E5E5E5",
            color: file && !uploading ? "#FFFFFF" : "#767676",
            border: "none",
            borderRadius: 4,
            padding: "13px 36px",
            fontFamily: "'Roboto', sans-serif",
            fontSize: 15,
            fontWeight: 700,
            cursor: file && !uploading ? "pointer" : "not-allowed",
            transition: "background 0.2s",
            minWidth: 180,
          }}
        >
          {uploading ? "Uploading…" : "Begin Conversion →"}
        </button>
      </div>
    </div>
  );
}
