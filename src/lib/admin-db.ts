import {
  createSupabaseServerClient,
  createSupabaseServiceClient,
} from "./supabase/server";
import type { AdminStats, CertificateRecord } from "@/types/certificate";

export async function getAdminDbClient() {
  const serviceClient = createSupabaseServiceClient();
  if (serviceClient) {
    return serviceClient;
  }
  return await createSupabaseServerClient();
}

export function computeAdminStats(
  certificates: CertificateRecord[]
): AdminStats {
  const today = new Date().toISOString().slice(0, 10);
  let verifiedCount = 0;
  let revokedCount = 0;
  let expiredCount = 0;
  let totalVerifications = 0;

  for (const cert of certificates) {
    totalVerifications += cert.verification_count ?? 0;
    const isExpiredByDate =
      cert.status === "verified" &&
      Boolean(cert.expiry_date) &&
      (cert.expiry_date as string) < today;

    if (cert.status === "revoked") {
      revokedCount += 1;
    } else if (cert.status === "expired" || isExpiredByDate) {
      expiredCount += 1;
    } else {
      verifiedCount += 1;
    }
  }

  return {
    totalCertificates: certificates.length,
    verifiedCount,
    revokedCount,
    expiredCount,
    totalVerifications,
  };
}

export function validateCertificateInput(body: Record<string, unknown>) {
  const apostille_number = String(body.apostille_number ?? "")
    .trim()
    .toUpperCase();
  const issuing_country = String(body.issuing_country ?? "").trim();
  const issuing_authority = String(body.issuing_authority ?? "").trim();
  const issue_date = String(body.issue_date ?? "").trim();
  const statusRaw = String(body.status ?? "verified").trim().toLowerCase();

  const validStatuses = new Set(["verified", "revoked", "expired"]);
  const status = validStatuses.has(statusRaw) ? statusRaw : "verified";

  if (!apostille_number) {
    return { error: "Apostille number is required." };
  }
  if (!/^[A-Z0-9][A-Z0-9\-_/]{2,60}$/.test(apostille_number)) {
    return {
      error:
        "Apostille number must be 3-61 characters (letters, numbers, -, _, /).",
    };
  }
  if (!issuing_country) {
    return { error: "Country of issue is required." };
  }
  if (!issuing_authority) {
    return { error: "Issuing authority is required." };
  }
  if (!issue_date || !/^\d{4}-\d{2}-\d{2}$/.test(issue_date)) {
    return { error: "Valid date of issue (YYYY-MM-DD) is required." };
  }

  const expiryRaw = body.expiry_date ? String(body.expiry_date).trim() : "";
  if (expiryRaw && !/^\d{4}-\d{2}-\d{2}$/.test(expiryRaw)) {
    return { error: "Expiry date must use YYYY-MM-DD format." };
  }

  const cleanOptional = (val: unknown) => {
    const s = typeof val === "string" ? val.trim() : "";
    return s.length > 0 ? s : null;
  };

  return {
    data: {
      apostille_number,
      status: status as "verified" | "revoked" | "expired",
      document_type: cleanOptional(body.document_type),
      holder_name: cleanOptional(body.holder_name),
      issuing_country,
      issuing_authority,
      issued_at: cleanOptional(body.issued_at),
      signed_by: cleanOptional(body.signed_by),
      capacity: cleanOptional(body.capacity),
      seal_stamp: cleanOptional(body.seal_stamp),
      notary_id: cleanOptional(body.notary_id),
      issue_date,
      expiry_date: expiryRaw || null,
      notes: cleanOptional(body.notes),
    },
  };
}
