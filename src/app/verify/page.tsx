import Link from "next/link";
import { PortalFooter } from "@/components/PortalFooter";
import { PortalHeader } from "@/components/PortalHeader";
import { VerifySearchForm } from "@/components/VerifySearchForm";
import { siteConfig } from "@/config/site";
import { getPortalSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: `Verify Certificate — ${siteConfig.brandName}`,
};

export default async function VerifyPage() {
  const settings = await getPortalSettings();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PortalHeader
        brandName={settings.brand_name}
        logoSrc={settings.header_logo_url ?? siteConfig.logoSrc}
      />

      <main className="flex-1 gov-section">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-foreground mb-3">
            {siteConfig.verifyPageTitle}
          </h1>
          <p className="text-muted-foreground mb-8">
            {siteConfig.verifyPageSubtitle}
          </p>
          <VerifySearchForm variant="page" />
          <p className="mt-4 text-xs text-muted-foreground">
            Sample IDs:{" "}
            <Link
              href={`/verify/${encodeURIComponent(siteConfig.exampleNumber)}`}
              className="font-mono underline underline-offset-4 hover:text-primary"
            >
              {siteConfig.exampleNumber}
            </Link>{" "}
            (Verified) &middot;{" "}
            <Link
              href="/verify/NAR-2023-SE-00091"
              className="font-mono underline underline-offset-4 hover:text-primary"
            >
              NAR-2023-SE-00091
            </Link>{" "}
            (Revoked)
          </p>
        </div>
      </main>

      <PortalFooter
        brandName={settings.brand_name}
        tagline={settings.tagline}
        logoSrc={settings.footer_logo_url ?? siteConfig.logoSrc}
      />
    </div>
  );
}
