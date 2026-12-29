import Link from "next/link";
import { siteConfig } from "@/config/site";

interface PortalFooterProps {
  brandName?: string;
  tagline?: string;
  logoSrc?: string;
}

export function PortalFooter({
  brandName = siteConfig.brandName,
  tagline = siteConfig.tagline,
  logoSrc = siteConfig.logoSrc,
}: PortalFooterProps) {
  return (
    <footer className="bg-card border-t border-border mt-auto print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand Column */}
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc || siteConfig.logoSrc}
                alt={siteConfig.logoAlt}
                width={26}
                height={26}
                className="w-6.5 h-6.5 object-contain shrink-0"
              />
              <h4 className="font-heading text-base font-semibold text-foreground">
                {brandName}
              </h4>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {tagline}
            </p>
          </div>

          {/* Quick Links Column */}
          <div>
            <h4 className="font-heading text-base font-semibold text-foreground mb-3">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/verify"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Verify Certificate
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal Column */}
          <div>
            <h4 className="font-heading text-base font-semibold text-foreground mb-3">
              {siteConfig.legalHeading}
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {siteConfig.legalText}
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border text-center text-xs text-muted-foreground">
          {siteConfig.copyrightText}
        </div>
      </div>
    </footer>
  );
}
