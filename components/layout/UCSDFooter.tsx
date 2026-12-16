function UCSDLogoMark() {
  return (
    <svg height={30} viewBox="0 0 170 44" aria-hidden="true" focusable="false">
      <g fill="#FFCD00">
        <rect x="2"  y="8" width="3.5" height="26" />
        <rect x="10" y="8" width="3.5" height="26" />
        <rect x="18" y="8" width="3.5" height="26" />
        <rect x="2"  y="8" width="19.5" height="3.5" />
        <rect x="4"  y="15" width="15.5" height="2.5" />
      </g>
      <text x="28" y="18" fontFamily="'Teko', sans-serif" fontSize="12" fontWeight="700" fill="#FFFFFF" letterSpacing="0.8">UC SAN DIEGO</text>
      <text x="28" y="32" fontFamily="'Roboto', sans-serif" fontSize="9" fontWeight="400" fill="#FFCD00" letterSpacing="0.3">University of California</text>
    </svg>
  );
}

const RESOURCE_LINKS = [
  { label: "Accessibility Statement", href: "/accessibility" },
  { label: "Privacy Policy",          href: "/privacy" },
  { label: "Terms of Use",            href: "/terms" },
  { label: "Site Feedback",           href: "/feedback" },
  { label: "Report a Web Issue",      href: "/report" },
];

export default function UCSDFooter() {
  return (
    <footer
      style={{
        background: "#182B49",
        borderTop: "3px solid #C69214",
        marginTop: "auto",
      }}
    >
      {/* Three-column grid */}
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "36px 24px 24px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 32,
        }}
      >
        {/* Column 1 — logo + address */}
        <div>
          <UCSDLogoMark />
          <address
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 13,
              color: "#aac0d8",
              fontStyle: "normal",
              lineHeight: 1.8,
              marginTop: 14,
            }}
          >
            9500 Gilman Drive<br />
            La Jolla, California 92093<br />
            (858) 534-2230
          </address>
        </div>

        {/* Column 2 — resource links */}
        <div>
          <h2
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 11,
              color: "#FFCD00",
              textTransform: "uppercase",
              letterSpacing: 0.8,
              marginBottom: 14,
              fontWeight: 700,
            }}
          >
            Resources
          </h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {RESOURCE_LINKS.map((link) => (
              <li key={link.href} style={{ marginBottom: 8 }}>
                <a
                  href={link.href}
                  style={{
                    fontFamily: "'Roboto', sans-serif",
                    fontSize: 13,
                    color: "#aac0d8",
                    textDecoration: "none",
                  }}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3 — accessibility commitment */}
        <div>
          <h2
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 11,
              color: "#FFCD00",
              textTransform: "uppercase",
              letterSpacing: 0.8,
              marginBottom: 14,
              fontWeight: 700,
            }}
          >
            Accessibility
          </h2>
          <p
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 12,
              color: "#aac0d8",
              lineHeight: 1.7,
              margin: 0,
            }}
          >
            UC San Diego is committed to ensuring all websites and digital
            communications conform to WCAG 2.1 AA standards. If you experience
            issues with this page, please{" "}
            <a
              href="/contact"
              style={{ color: "#00C6D7", textDecoration: "none" }}
            >
              contact the Web Technology Services team
            </a>
            .
          </p>
        </div>
      </div>

      {/* Bottom bar */}
      <div
        style={{
          borderTop: "1px solid #2e4a6e",
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            padding: "12px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <span
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 12,
              color: "#7a99bb",
            }}
          >
            © {new Date().getFullYear()} Regents of the University of
            California. All rights reserved.
          </span>
          <span
            style={{
              fontFamily: "'Roboto', sans-serif",
              fontSize: 12,
              color: "#7a99bb",
            }}
          >
            IT Services · Web Technology Services
          </span>
        </div>
      </div>
    </footer>
  );
}
