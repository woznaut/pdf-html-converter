"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

export default function UCSDNav() {
  const pathname = usePathname();

  return (
    <nav className="layout-navbar" aria-label="Primary navigation">
      <ul className="navbar-list">
        <li>
          <Link
            href="/"
            className="navbar-link"
            aria-current={pathname === "/" ? "page" : undefined}
          >
            Convert a PDF
          </Link>
        </li>
        <li>
          <a
            href="https://accessibility.ucsd.edu/checklists/websites.html"
            target="_blank"
            rel="noopener noreferrer"
            className="navbar-link"
          >
            Accessibility guidance (opens in a new tab)
          </a>
        </li>
      </ul>
    </nav>
  );
}
