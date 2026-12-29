import type { PublicCertificate, VerifyResponse } from "@/types/certificate";
import { getSupabaseEnv } from "./supabase/env";
import {
  createSupabaseServerClient,
  createSupabaseServiceClient,
} from "./supabase/server";

const DEMO_CERTIFICATES: Record<string, PublicCertificate> = {
  "NAR-2024-SE-00142": {
    id: "demo-00142",
    apostille_number: "NAR-2024-SE-00142",
    status: "verified",
    document_type: null,
    holder_name: null,
    issuing_country: "Sweden",
    issuing_authority: "Notarius Publicus Stockholm",
    signed_by: "Anna Bergstrom",
    capacity: null,
    seal_stamp: null,
    issue_date: "2024-05-14",
    expiry_date: null,
    notes: null,
    verification_count: 14,
    last_verified_at: new Date().toISOString(),
  },
  "165657-361297": {
    id: "demo-165657",
    apostille_number: "165657-361297",
    status: "verified",
    document_type: null,
    holder_name: null,
    issuing_country: "Sweden",
    issuing_authority: "Notarius Publicus",
    signed_by: "Official Signatory",
    capacity: null,
    seal_stamp: null,
    issue_date: "2026-12-15",
    expiry_date: null,
    notes: null,
    verification_count: 5,
    last_verified_at: new Date().toISOString(),
  },
  "NAR-2025-SE-00289": {
    id: "demo-00289",
    apostille_number: "NAR-2025-SE-00289",
    status: "verified",
    document_type: "University Degree Certificate",
    holder_name: "Sofia Holm",
    issuing_country: "Sweden",
    issuing_authority: "Notarius Publicus Gothenburg",
    signed_by: "Johan Lind",
    capacity: "Authorized Public Notary",
    seal_stamp: "NP-GBG-2025-0289",
    issue_date: "2025-02-10",
    expiry_date: null,
    notes: "Certified original academic transcript and diploma.",
    verification_count: 7,
    last_verified_at: new Date().toISOString(),
  },
  "NAR-2023-SE-00091": {
    id: "demo-00091",
    apostille_number: "NAR-2023-SE-00091",
    status: "revoked",
    document_type: "Commercial Power of Attorney",
    holder_name: "Nordic Trade AB",
    issuing_country: "Sweden",
    issuing_authority: "Notarius Publicus Malmo",
    signed_by: "Henrik Nystrom",
    capacity: "Notarius Publicus",
    seal_stamp: "NP-MLM-2023-0091",
    issue_date: "2023-09-01",
    expiry_date: null,
    notes: "Certificate revoked upon issuer request due to document amendment.",
    verification_count: 3,
    last_verified_at: new Date().toISOString(),
  },
};

export function normalizeApostilleNumber(raw: string): string {
  return decodeURIComponent(raw).trim().toUpperCase();
}

export function computeEffectiveStatus(
  cert: PublicCertificate
): PublicCertificate["status"] {
  if (cert.status === "verified" && cert.expiry_date) {
    const today = new Date().toISOString().slice(0, 10);
    if (cert.expiry_date < today) {
      return "expired";
    }
  }
  return cert.status;
}

export async function verifyApostilleNumber(
  rawNumber: string
): Promise<VerifyResponse> {
  const cleanNumber = normalizeApostilleNumber(rawNumber);
  const { isConfigured } = getSupabaseEnv();

  // When Supabase is not configured yet, serve sample preview records so UI can be inspected
  if (!isConfigured) {
    const demoMatch = cleanNumber ? DEMO_CERTIFICATES[cleanNumber] : undefined;
    if (demoMatch) {
      return {
        configured: false,
        demoMode: true,
        found: true,
        certificate: demoMatch,
      };
    }
    return {
      configured: false,
      demoMode: true,
      found: false,
    };
  }

  if (!cleanNumber) {
    return {
      configured: true,
      found: false,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      configured: false,
      found: false,
      error: "Unable to initialize Supabase server client.",
    };
  }

  // Primary path: secure PostgreSQL RPC verify_certificate(p_number)
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "verify_certificate",
    { p_number: cleanNumber }
  );

  if (!rpcError && rpcData && typeof rpcData === "object") {
    const payload = rpcData as {
      found?: boolean;
      certificate?: PublicCertificate;
    };
    if (payload.found && payload.certificate) {
      return {
        configured: true,
        found: true,
        certificate: payload.certificate,
      };
    }
    return {
      configured: true,
      found: false,
    };
  }

  // Fallback path if service role key is set and RPC has not been installed yet
  const serviceClient = createSupabaseServiceClient();
  if (serviceClient) {
    const { data: row, error: queryError } = await serviceClient
      .from("certificates")
      .select(
        "id, apostille_number, status, document_type, holder_name, issuing_country, issuing_authority, signed_by, capacity, seal_stamp, issue_date, expiry_date, notes, verification_count, last_verified_at"
      )
      .ilike("apostille_number", cleanNumber)
      .maybeSingle();

    if (queryError) {
      return {
        configured: true,
        found: false,
        error: queryError.message,
      };
    }

    if (!row) {
      return {
        configured: true,
        found: false,
      };
    }

    const cert = row as PublicCertificate;
    return {
      configured: true,
      found: true,
      certificate: {
        ...cert,
        status: computeEffectiveStatus(cert),
      },
    };
  }

  return {
    configured: true,
    found: false,
    error: rpcError?.message ?? "Verification query failed.",
  };
}
