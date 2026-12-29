import { VerificationLookupView } from "@/components/VerificationLookupView";
import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ apostilleNumber: string }>;
}) {
  const { apostilleNumber } = await params;
  const clean = decodeURIComponent(apostilleNumber).trim().toUpperCase();
  return {
    title: `${clean} — ${siteConfig.brandName}`,
  };
}

export default async function ShortVerifyDetailPage({
  params,
}: {
  params: Promise<{ apostilleNumber: string }>;
}) {
  const { apostilleNumber } = await params;
  return <VerificationLookupView rawApostilleNumber={apostilleNumber} />;
}
