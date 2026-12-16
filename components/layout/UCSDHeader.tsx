import Link from "next/link";

interface UCSDHeaderProps {
  siteName: string;
  siteSubtitle?: string;
}

export default function UCSDHeader({
  siteName,
  siteSubtitle,
}: UCSDHeaderProps) {
  return (
    <header className="layout-header">
      <section aria-label="Site Name" className="layout-title">
        <div className="layout-container">
          <div className="title-content">
            <div>
              <Link href="/" className="title-header">
                {siteName}
              </Link>
              {siteSubtitle ? (
                <p className="title-subtitle">{siteSubtitle}</p>
              ) : null}
            </div>
            <a
              href="https://www.ucsd.edu"
              target="_blank"
              rel="noopener noreferrer"
              className="title-logo"
            >
              UC San Diego (opens in a new tab)
            </a>
          </div>
        </div>
      </section>
    </header>
  );
}
