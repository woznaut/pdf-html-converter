import type { Metadata } from "next";
import "./globals.css";
import UCSDHeader from "@/components/layout/UCSDHeader";
import UCSDNav from "@/components/layout/UCSDNav";
import UCSDFooter from "@/components/layout/UCSDFooter";

export const metadata: Metadata = {
  title: "PDF Accessibility Converter | UC San Diego",
  description:
    "Convert PDF documents into semantic, accessible HTML aligned with WCAG 2.1 AA checks and UC San Diego web guidance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="app-shell">
          <a href="#main-content" className="skip-nav">
            Skip to main content
          </a>

          <UCSDHeader
            siteName="PDF Accessibility Converter"
            siteSubtitle="IT Services - Web Technology Services"
          />
          <UCSDNav />

          <main id="main-content" tabIndex={-1} className="layout-main">
            <div className="layout-content">{children}</div>
          </main>

          <UCSDFooter />
        </div>
      </body>
    </html>
  );
}
