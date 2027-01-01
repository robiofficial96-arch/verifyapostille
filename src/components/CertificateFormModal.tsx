"use client";

import { useState, type FormEvent } from "react";
import { FileDown, Sparkles, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import type {
  CertificateRecord,
  CertificateStatus,
  PortalSettings,
} from "@/types/certificate";

interface CertificateFormModalProps {
  open: boolean;
  editing: CertificateRecord | null;
  defaults: PortalSettings;
  onClose: () => void;
  onSaved: (
    certificate: CertificateRecord,
    isEdit: boolean,
    downloadPdf?: boolean
  ) => void;
}

function generateCertificateCode() {
  const part1 = Math.floor(100000 + Math.random() * 900000);
  const part2 = Math.floor(100000 + Math.random() * 900000);
  return `${part1}-${part2}`;
}

export function CertificateFormModal({
  open,
  editing,
  defaults,
  onClose,
  onSaved,
}: CertificateFormModalProps) {
  if (!open) return null;

  return (
    <CertificateFormDialog
      key={editing ? editing.id : "new-certificate"}
      editing={editing}
      defaults={defaults}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function CertificateFormDialog({
  editing,
  defaults,
  onClose,
  onSaved,
}: Omit<CertificateFormModalProps, "open">) {
  const [apostilleNumber, setApostilleNumber] = useState(() =>
    editing ? editing.apostille_number : generateCertificateCode()
  );
  const [status, setStatus] = useState<CertificateStatus>(
    editing ? editing.status : "verified"
  );
  const [documentType, setDocumentType] = useState(
    editing?.document_type ?? ""
  );
  const [holderName, setHolderName] = useState(
    editing?.holder_name ?? ""
  );
  const [issuingCountry, setIssuingCountry] = useState<string>(
    editing
      ? editing.issuing_country
      : defaults.default_country || siteConfig.defaultCountry
  );
  const [issuingAuthority, setIssuingAuthority] = useState<string>(
    editing
      ? editing.issuing_authority
      : defaults.default_authority || siteConfig.defaultAuthority
  );
  const [issuedAt, setIssuedAt] = useState<string>(
    editing ? editing.issued_at ?? "" : defaults.default_place ?? ""
  );
  const [signedBy, setSignedBy] = useState(
    editing ? editing.signed_by ?? "" : defaults.default_signed_by ?? ""
  );
  const [capacity, setCapacity] = useState(
    editing ? editing.capacity ?? "" : defaults.default_capacity ?? "Notary Public"
  );
  const [sealStamp, setSealStamp] = useState(
    editing ? editing.seal_stamp ?? "" : defaults.default_seal_stamp ?? ""
  );
  const [notaryId, setNotaryId] = useState(
    editing ? editing.notary_id ?? "" : defaults.default_notary_id ?? ""
  );
  const [issueDate, setIssueDate] = useState(() =>
    editing ? editing.issue_date : new Date().toISOString().slice(0, 10)
  );
  const [expiryDate, setExpiryDate] = useState(editing?.expiry_date ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveCertificate = async (downloadPdf: boolean) => {
    setError(null);
    setSaving(true);

    const payload = {
      apostille_number: apostilleNumber.trim().toUpperCase(),
      status,
      document_type: documentType.trim(),
      holder_name: holderName.trim(),
      issuing_country: issuingCountry.trim(),
      issuing_authority: issuingAuthority.trim(),
      issued_at: issuedAt.trim(),
      signed_by: signedBy.trim(),
      capacity: capacity.trim(),
      seal_stamp: sealStamp.trim(),
      notary_id: notaryId.trim(),
      issue_date: issueDate,
      expiry_date: expiryDate || null,
      notes: notes.trim(),
    };

    try {
      const url = editing
        ? `/api/admin/certificates/${editing.id}`
        : "/api/admin/certificates";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save certificate.");
        setSaving(false);
        return;
      }

      onSaved(data.certificate as CertificateRecord, Boolean(editing), downloadPdf);
      setSaving(false);
      onClose();
    } catch {
      setError("Network error while saving certificate.");
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await saveCertificate(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
    >
      <div className="gov-card-elevated w-full max-w-2xl overflow-hidden my-8 animate-fade-in">
        <div className="h-1.5 bg-primary" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2
            id="cert-modal-title"
            className="font-heading text-lg font-semibold text-foreground"
          >
            {editing ? "Edit Apostille Certificate" : "Issue New Certificate"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded bg-destructive/10 border border-destructive/30 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Apostille Number (8. N&deg;) *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={apostilleNumber}
                  onChange={(e) => setApostilleNumber(e.target.value)}
                  placeholder="163750-343796"
                  className="gov-input py-2! font-mono text-sm!"
                  required
                />
                {!editing && (
                  <button
                    type="button"
                    onClick={() => setApostilleNumber(generateCertificateCode())}
                    title="Auto-generate number"
                    className="px-3 rounded border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Status *
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as CertificateStatus)
                }
                className="gov-input py-2!"
              >
                <option value="verified">Verified (Active)</option>
                <option value="revoked">Revoked</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Company / Holder Name
              </label>
              <input
                type="text"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Company or holder name"
                className="gov-input py-2!"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Issue Date (6. the) *
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="gov-input py-2!"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="gov-input py-2!"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Document Type
              </label>
              <input
                type="text"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                placeholder="Optional (e.g. True Copy, Certificate)"
                className="gov-input py-2!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Issuing Country (1. Country) *
              </label>
              <input
                type="text"
                value={issuingCountry}
                onChange={(e) => setIssuingCountry(e.target.value)}
                className="gov-input py-2!"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Place / City (5. at)
              </label>
              <input
                type="text"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                placeholder="e.g. Stockholm"
                className="gov-input py-2!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Issuing Authority (7. by) *
              </label>
              <input
                type="text"
                value={issuingAuthority}
                onChange={(e) => setIssuingAuthority(e.target.value)}
                className="gov-input py-2!"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Signed By (2. &amp; Page 2)
              </label>
              <input
                type="text"
                value={signedBy}
                onChange={(e) => setSignedBy(e.target.value)}
                placeholder="Official / Notary name"
                className="gov-input py-2!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Acting Capacity (3.)
              </label>
              <input
                type="text"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="e.g. Notary Public"
                className="gov-input py-2!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Seal / Stamp (4. &amp; 9.)
              </label>
              <input
                type="text"
                value={sealStamp}
                onChange={(e) => setSealStamp(e.target.value)}
                placeholder="e.g. Notary Public Solna"
                className="gov-input py-2!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Official / Notary ID (Page 2)
              </label>
              <input
                type="text"
                value={notaryId}
                onChange={(e) => setNotaryId(e.target.value)}
                placeholder="Optional ID number"
                className="gov-input py-2!"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Registry Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note visible on verification result"
              className="gov-input py-2!"
            />
          </div>

          <div className="pt-4 border-t border-border flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded border border-border bg-card hover:bg-muted transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveCertificate(true)}
              className="gov-btn-accent text-sm! py-2! px-4!"
            >
              <FileDown className="w-4 h-4" />
              {saving ? "Saving..." : "Save & Download PDF"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="gov-btn-primary text-sm! py-2! px-5!"
            >
              {saving
                ? "Saving..."
                : editing
                ? "Save Changes"
                : "Create Certificate"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
