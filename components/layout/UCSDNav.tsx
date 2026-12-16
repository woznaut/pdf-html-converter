"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

const NAV_LINKS = [
  { label: "Home",               href: "/" },
  { label: "Documentation",      href: "/docs" },
  { label: "Accessibility Guide", href: "/accessibility" },
  { label: "About",              href: "/about" },
  { label: "Contact",            href: "/contact" },
];

export default function UCSDNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary navigation"
      style={{
        background: "#00629B",
        borderBottom: "1px solid #005588",
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          overflowX: "auto",
        }}
      >
        {NAV_LINKS.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              style={{
                color: isActive ? "#FFCD00" : "#FFFFFF",
                textDecoration: "none",
                fontFamily: "'Roboto', sans-serif",
                fontSize: 14,
                fontWeight: isActive ? 700 : 400,
                padding: "13px 16px",
                display: "inline-block",
                whiteSpace: "nowrap",
                borderBottom: isActive
                  ? "3px solid #FFCD00"
                  : "3px solid transparent",
              }}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
