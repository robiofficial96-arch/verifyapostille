export const siteConfig = {
  // Brand & Header — Edit these values to customize your portal later
  brandName: "Verify Apostille",
  registrySubtitle: "Digital Apostille Registry",
  tagline: "Official digital verification of Apostille certificates.",
  logoSrc: "/crest.svg",
  logoAlt: "Registry Seal",

  // Hero Section
  heroTitle: "Verify an Apostille Certificate",
  heroSubtitle:
    "Use our secure verification system to confirm the authenticity of an Apostille certificate.",
  inputPlaceholder: "Enter Apostille Number",
  heroCtaLabel: "Verify Certificate",
  exampleNumber: "NAR-2024-SE-00142",

  // Dedicated /verify Page
  verifyPageTitle: "Verify Apostille Certificate",
  verifyPageSubtitle: "Enter the Apostille number to verify its authenticity.",
  verifyButtonLabel: "Verify",

  // Not Found State
  notFoundTitle: "Certificate Not Found",
  notFoundDescription:
    "This Apostille number does not exist in the registry. Please verify the number and try again.",

  // Footer
  legalHeading: "Legal",
  legalText:
    "This platform is provided for certificate verification purposes. All data is handled in accordance with applicable data protection regulations.",
  copyrightText: "© 2026 Verify Apostille. All rights reserved.",

  // Default Certificate Issuing Values (used as defaults in Admin form)
  defaultCountry: "Sweden",
  defaultAuthority: "Notarius Publicus",
} as const;
