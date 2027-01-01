import { PortalFooter } from "./PortalFooter";
import { PortalHeader } from "./PortalHeader";
import { VerifySearchForm } from "./VerifySearchForm";
import { CertificateResultCard } from "./CertificateResultCard";
import { siteConfig } from "@/config/site";
import {
  normalizeApostilleNumber,
  verifyApostilleNumber,
} from "@/lib/certificates";
import { getPortalSettings } from "@/lib/settings";

interface VerificationLookupViewProps {
  rawApostilleNumber: string;
}

export async function VerificationLookupView({
  rawApostilleNumber,
}: VerificationLookupViewProps) {
  const cleanNumber = normalizeApostilleNumber(rawApostilleNumber);
  const [result, settings] = await Promise.all([
    verifyApostilleNumber(cleanNumber),
    getPortalSettings(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PortalHeader
        brandName={settings.brand_name}
        logoSrc={settings.header_logo_url ?? siteConfig.logoSrc}
      />

      <main className="flex-1 gov-section">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-10 print:hidden">
            <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-foreground mb-3">
              {siteConfig.verifyPageTitle}
            </h1>
            <p className="text-muted-foreground mb-8">
              {siteConfig.verifyPageSubtitle}
            </p>
            <VerifySearchForm variant="page" initialValue={cleanNumber} />
          </div>

          <CertificateResultCard
            configured={result.configured}
            demoMode={result.demoMode}
            found={result.found}
            certificate={result.certificate}
            queriedNumber={cleanNumber}
            siteBaseUrl={settings.site_base_url}
            error={result.error}
          />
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
