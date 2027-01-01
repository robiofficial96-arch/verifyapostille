export type CertificateStatus = "verified" | "revoked" | "expired";

export interface PublicCertificate {
  id: string;
  apostille_number: string;
  status: CertificateStatus;
  document_type: string | null;
  holder_name: string | null;
  issuing_country: string;
  issuing_authority: string;
  issued_at?: string | null;
  signed_by: string | null;
  capacity: string | null;
  seal_stamp: string | null;
  notary_id?: string | null;
  issue_date: string;
  expiry_date: string | null;
  notes: string | null;
  verification_count: number;
  last_verified_at: string | null;
}

export interface CertificateRecord extends PublicCertificate {
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface VerifyResponse {
  configured: boolean;
  demoMode?: boolean;
  found: boolean;
  certificate?: PublicCertificate;
  error?: string;
}

export interface VerificationLogRecord {
  id: string;
  certificate_id: string | null;
  queried_number: string;
  found: boolean;
  queried_at: string;
}

export interface AdminStats {
  totalCertificates: number;
  verifiedCount: number;
  revokedCount: number;
  expiredCount: number;
  totalVerifications: number;
}

export interface PortalSettings {
  id: string;
  brand_name: string;
  tagline: string;
  header_logo_url: string | null;
  footer_logo_url: string | null;
  signature_image_url: string | null;
  site_base_url: string | null;
  default_country: string;
  default_place: string | null;
  default_authority: string;
  default_signed_by: string | null;
  default_capacity: string | null;
  default_seal_stamp: string | null;
  default_notary_id: string | null;
  updated_at?: string;
}
