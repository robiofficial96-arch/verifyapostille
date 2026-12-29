import { PortalFooter } from "@/components/PortalFooter";
import { PortalHeader } from "@/components/PortalHeader";
import { VerifySearchForm } from "@/components/VerifySearchForm";
import { siteConfig } from "@/config/site";
import { getPortalSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getPortalSettings();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PortalHeader
        brandName={settings.brand_name}
        logoSrc={settings.header_logo_url ?? siteConfig.logoSrc}
      />

      {/* Main Content */}
      <main className="flex-1 flex flex-col bg-background">
        <section className="bg-primary text-primary-foreground py-20 sm:py-28">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight mb-5">
              {siteConfig.heroTitle}
            </h1>
            <p className="text-lg sm:text-xl text-primary-foreground/85 mb-10 max-w-2xl mx-auto leading-relaxed">
              {siteConfig.heroSubtitle}
            </p>
            <VerifySearchForm variant="hero" />
          </div>
        </section>
      </main>

      <PortalFooter
        brandName={settings.brand_name}
        tagline={settings.tagline}
        logoSrc={settings.footer_logo_url ?? siteConfig.logoSrc}
      />
    </div>
  );
}
