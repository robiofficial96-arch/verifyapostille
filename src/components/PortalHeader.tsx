"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { siteConfig } from "@/config/site";

interface PortalHeaderProps {
  brandName?: string;
  logoSrc?: string;
}

export function PortalHeader({
  brandName = siteConfig.brandName,
  logoSrc = siteConfig.logoSrc,
}: PortalHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = pathname === "/";
  const isVerify =
    pathname.startsWith("/verify") || pathname.startsWith("/v/");

  return (
    <header className="gov-header print:hidden">
      {/* Top 4px yellow accent stripe */}
      <div className="h-1 w-full bg-accent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-20 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-3 text-primary-foreground hover:opacity-95 transition-opacity"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc || siteConfig.logoSrc}
              alt={siteConfig.logoAlt}
              width={32}
              height={32}
              className="w-8 h-8 object-contain shrink-0"
            />
            <span className="font-heading text-xl font-semibold tracking-tight">
              {brandName}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-2 text-sm font-medium"
          >
            <Link
              href="/"
              className={`px-4 py-2 rounded transition-colors ${
                isHome
                  ? "bg-sidebar-accent text-primary-foreground"
                  : "text-primary-foreground/85 hover:text-primary-foreground hover:bg-sidebar-accent/60"
              }`}
            >
              Home
            </Link>
            <Link
              href="/verify"
              className={`px-4 py-2 rounded transition-colors ${
                isVerify
                  ? "bg-sidebar-accent text-primary-foreground"
                  : "text-primary-foreground/85 hover:text-primary-foreground hover:bg-sidebar-accent/60"
              }`}
            >
              Verify Apostille
            </Link>
          </nav>

          {/* Mobile Hamburger */}
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded text-primary-foreground hover:bg-sidebar-accent transition-colors"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden pb-4 pt-1 flex flex-col gap-1 border-t border-primary-foreground/15"
          >
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`px-3 py-2.5 rounded text-sm font-medium transition-colors ${
                isHome
                  ? "bg-sidebar-accent text-primary-foreground"
                  : "text-primary-foreground/85 hover:bg-sidebar-accent/60"
              }`}
            >
              Home
            </Link>
            <Link
              href="/verify"
              onClick={() => setMobileOpen(false)}
              className={`px-3 py-2.5 rounded text-sm font-medium transition-colors ${
                isVerify
                  ? "bg-sidebar-accent text-primary-foreground"
                  : "text-primary-foreground/85 hover:bg-sidebar-accent/60"
              }`}
            >
              Verify Apostille
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
