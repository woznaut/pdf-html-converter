"use client";

interface UCSDHeaderProps {
  siteName: string;
  siteSubtitle?: string;
}

function UCSDLogoMark() {
  return (
    <svg
      height={38}
      viewBox="0 0 170 44"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block" }}
    >
      {/* Trident mark in UCSD yellow */}
      <g fill="#FFCD00">
        <rect x="2"  y="8" width="3.5" height="26" />
        <rect x="10" y="8" width="3.5" height="26" />
        <rect x="18" y="8" width="3.5" height="26" />
        <rect x="2"  y="8" width="19.5" height="3.5" />
        <rect x="4"  y="15" width="15.5" height="2.5" />
      </g>
      {/* "UC SAN DIEGO" wordmark in white */}
      <text
        x="28" y="18"
        fontFamily="'Teko', sans-serif"
        fontSize="12"
        fontWeight="700"
        fill="#FFFFFF"
        letterSpacing="0.8"
      >
        UC SAN DIEGO
      </text>
      <text
        x="28" y="32"
        fontFamily="'Roboto', sans-serif"
        fontSize="9"
        fontWeight="400"
        fill="#FFCD00"
        letterSpacing="0.3"
      >
        University of California
      </text>
    </svg>
  );
}

export default function UCSDHeader({ siteName, siteSubtitle }: UCSDHeaderProps) {
  return (
    <header
      style={{
        background: "#182B49",
        borderBottom: "3px solid #C69214",
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 68,
        }}
      >
        {/* Site identity — left */}
        <div>
          <a
            href="/"
            style={{
              color: "#FFFFFF",
              textDecoration: "none",
              fontFamily: "'Roboto', sans-serif",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: 0.2,
            }}
          >
            {siteName}
          </a>
          {siteSubtitle && (
            <div
              style={{
                color: "#FFCD00",
                fontFamily: "'Roboto', sans-serif",
                fontSize: 11,
                marginTop: 2,
                letterSpacing: 0.6,
                textTransform: "uppercase",
              }}
            >
              {siteSubtitle}
            </div>
          )}
        </div>

        {/* UC San Diego logo — right, links to ucsd.edu */}
        <a
          href="https://ucsd.edu"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="UC San Diego — go to the main university website (opens in new tab)"
          style={{ display: "block" }}
        >
          <UCSDLogoMark />
        </a>
      </div>
    </header>
  );
}
