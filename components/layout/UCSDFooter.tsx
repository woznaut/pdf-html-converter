const RESOURCE_LINKS = [
  {
    label: "UC San Diego Accessibility (opens in a new tab)",
    href: "https://accessibility.ucsd.edu/",
  },
  {
    label: "Privacy (opens in a new tab)",
    href: "https://www.ucsd.edu/about/privacy.html",
  },
  {
    label: "Terms of Use (opens in a new tab)",
    href: "https://www.ucsd.edu/about/terms-of-use.html",
  },
  { label: "Report a web issue by email", href: "mailto:it@ucsd.edu" },
];

export default function UCSDFooter() {
  return (
    <footer className="footer layout-footer">
      <div className="layout-container">
        <div className="footer-content">
          <div>
            <a
              href="https://www.ucsd.edu"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src="https://cdn.ucsd.edu/developer/decorator/5.0.2/img/ucsd-footer-logo-white.png"
                alt="UCSD homepage (opens in a new tab)"
                width={158}
                height={30}
                className="footer-logo"
              />
            </a>
            <address className="footer-address">
              9500 Gilman Drive
              <br />
              La Jolla, California 92093
              <br />
              (858) 534-2230
            </address>
          </div>

          <nav aria-label="Resource links">
            <h2 className="footer-heading">Resources</h2>
            <ul className="footer-links">
              {RESOURCE_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="footer-heading">Accessibility</h2>
            <p>
              This converter is aligned with the accessibility checks included
              in the application. It does not replace manual review with
              assistive technology or an authorized UC San Diego accessibility
              review.
            </p>
            <a href="https://accessibility.ucsd.edu/report-a-concern/">
              Report an accessibility concern
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            &copy; {new Date().getFullYear()} Regents of the University of
            California. All rights reserved.
          </span>
          <span>IT Services - Web Technology Services</span>
        </div>
      </div>
    </footer>
  );
}
