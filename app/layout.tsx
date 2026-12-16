import type { Metadata } from "next";
import "./globals.css";
import UCSDHeader from "@/components/layout/UCSDHeader";
import UCSDNav from "@/components/layout/UCSDNav";
import UCSDFooter from "@/components/layout/UCSDFooter";

export const metadata: Metadata = {
  title: "PDF Accessibility Converter | UC San Diego",
  description:
    "Convert PDF documents to WCAG 2.1 AA conformant web pages, retaining layout and images while ensuring full screen reader compatibility.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        {/* WCAG 2.4.1 — Skip navigation */}
        <a href="#main-content" className="skip-nav">
          Skip to main content
        </a>

        <UCSDHeader
          siteName="PDF Accessibility Converter"
          siteSubtitle="IT Services · Web Technology Services"
        />
        <UCSDNav />

        <main id="main-content" tabIndex={-1} style={{ flex: 1, padding: "40px 24px" }}>
          <div style={{ maxWidth: 1100, margin: "0 auto" }}>
            {children}
          </div>
        </main>

        <UCSDFooter />
      </body>
    </html>
  );
}
