"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { siteConfig } from "@/config/site";

interface VerifySearchFormProps {
  variant?: "hero" | "page";
  initialValue?: string;
}

export function VerifySearchForm({
  variant = "hero",
  initialValue = "",
}: VerifySearchFormProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = value.trim().toUpperCase();
    if (!cleaned) return;
    setSubmitting(true);
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
    setTimeout(() => setSubmitting(false), 600);
  };

  if (variant === "hero") {
    return (
      <div className="w-full max-w-xl mx-auto">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="w-5 h-5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={siteConfig.inputPlaceholder}
              aria-label={siteConfig.inputPlaceholder}
              className="gov-input pl-11! bg-card! text-foreground! border-0! shadow-sm"
              required
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="gov-btn-accent shrink-0 shadow-sm"
          >
            {submitting ? "Verifying..." : siteConfig.heroCtaLabel}
          </button>
        </form>
        <p className="mt-4 text-sm text-primary-foreground/75">
          Example:{" "}
          <button
            type="button"
            onClick={() => setValue(siteConfig.exampleNumber)}
            className="underline decoration-primary-foreground/40 underline-offset-4 hover:text-primary-foreground transition-colors cursor-pointer"
          >
            {siteConfig.exampleNumber}
          </button>
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-3 w-full"
    >
      <div className="relative flex-1">
        <Search
          aria-hidden="true"
          className="w-5 h-5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={siteConfig.inputPlaceholder}
          aria-label={siteConfig.inputPlaceholder}
          className="gov-input pl-11!"
          required
        />
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="gov-btn-primary shrink-0"
      >
        {submitting ? "Verifying..." : siteConfig.verifyButtonLabel}
      </button>
    </form>
  );
}
