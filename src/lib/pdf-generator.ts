import { PDFDocument, PDFImage, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import type { CertificateRecord, PortalSettings } from "@/types/certificate";

function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\xFF]/g, " ");
}

function formatSlashDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed.replace(/-/g, "/");
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}/${mm}/${dd}`;
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizeWinAnsi(text).replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function loadSignatureImage(
  pdfDoc: PDFDocument,
  source: string | null | undefined
): Promise<PDFImage | null> {
  if (!source) return null;
  const trimmed = source.trim();
  if (!trimmed) return null;

  try {
    let bytes: Uint8Array | null = null;
    let isJpeg = false;

    const dataMatch = trimmed.match(
      /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i
    );
    if (dataMatch) {
      isJpeg = dataMatch[1].toLowerCase() !== "png";
      bytes = Buffer.from(dataMatch[2], "base64");
    } else if (/^https?:\/\//i.test(trimmed)) {
      const res = await fetch(trimmed);
      if (!res.ok) return null;
      const contentType = res.headers.get("content-type") ?? "";
      isJpeg = /jpe?g/i.test(contentType);
      bytes = new Uint8Array(await res.arrayBuffer());
    }

    if (!bytes || bytes.length === 0) return null;

    // Inspect PNG magic bytes (89 50 4E 47)
    const looksPng =
      bytes.length > 4 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;

    if (looksPng) {
      return await pdfDoc.embedPng(bytes);
    }
    if (isJpeg || (bytes[0] === 0xff && bytes[1] === 0xd8)) {
      return await pdfDoc.embedJpg(bytes);
    }
    return await pdfDoc.embedPng(bytes);
  } catch {
    return null;
  }
}

export async function generateApostillePdfBytes(
  certificate: CertificateRecord,
  settings: PortalSettings,
  baseUrl: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const verifyUrl = `${cleanBase}/v/${encodeURIComponent(
    certificate.apostille_number
  )}`;

  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    width: 320,
    margin: 1,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  const signatureImage = await loadSignatureImage(
    pdfDoc,
    settings.signature_image_url
  );

  const black = rgb(0.08, 0.08, 0.08);
  const muted = rgb(0.28, 0.28, 0.28);
  const borderGray = rgb(0.82, 0.82, 0.82);

  // ===========================================================================
  // PAGE 1 — Hague Apostille Certificate Grid + QR Code
  // ===========================================================================
  const page1 = pdfDoc.addPage([595.28, 841.89]); // A4

  const tableX = 104;
  const tableW = 387;
  const midX = 328;
  const labelX = tableX + 10;
  const valueX = 352;
  const valueMaxW = tableX + tableW - valueX - 10;

  let curY = 740;

  const drawRowBox = (height: number, drawTopBorder = true) => {
    const bottomY = curY - height;
    // Left & right border
    page1.drawLine({
      start: { x: tableX, y: curY },
      end: { x: tableX, y: bottomY },
      thickness: 0.75,
      color: borderGray,
    });
    page1.drawLine({
      start: { x: tableX + tableW, y: curY },
      end: { x: tableX + tableW, y: bottomY },
      thickness: 0.75,
      color: borderGray,
    });
    if (drawTopBorder) {
      page1.drawLine({
        start: { x: tableX, y: curY },
        end: { x: tableX + tableW, y: curY },
        thickness: 0.75,
        color: borderGray,
      });
    }
    page1.drawLine({
      start: { x: tableX, y: bottomY },
      end: { x: tableX + tableW, y: bottomY },
      thickness: 0.75,
      color: borderGray,
    });
    const topY = curY;
    curY = bottomY;
    return { topY, bottomY };
  };

  const drawCentered = (
    text: string,
    y: number,
    font: PDFFont,
    size: number,
    color = black
  ) => {
    const clean = sanitizeWinAnsi(text);
    const w = font.widthOfTextAtSize(clean, size);
    page1.drawText(clean, {
      x: (595.28 - w) / 2,
      y,
      size,
      font,
      color,
    });
  };

  // Title Header Block
  {
    const { topY } = drawRowBox(54, true);
    drawCentered("APOSTILLE", topY - 24, fontBold, 13, black);
    drawCentered(
      "(Convention de La Haye du 5 octobre 1961)",
      topY - 40,
      fontRegular,
      9.5,
      black
    );
  }

  // Row 1: Country
  {
    const { topY } = drawRowBox(36, false);
    page1.drawText("1.", { x: labelX, y: topY - 15, size: 10, font: fontBold, color: black });
    page1.drawText("Country:", { x: labelX + 18, y: topY - 15, size: 10, font: fontBold, color: black });
    page1.drawText("Pays / Pais:", { x: labelX + 18, y: topY - 26, size: 8, font: fontRegular, color: muted });
    page1.drawText(sanitizeWinAnsi(certificate.issuing_country), {
      x: valueX,
      y: topY - 20,
      size: 9.5,
      font: fontRegular,
      color: black,
    });
  }

  // Sub-banner: This Public Document
  {
    const { topY } = drawRowBox(32, false);
    drawCentered("This Public Document", topY - 14, fontBold, 9.5, black);
    drawCentered(
      sanitizeWinAnsi("Le présent acte public / El presente documento público"),
      topY - 25,
      fontRegular,
      7.5,
      muted
    );
  }

  const signerText =
    certificate.signed_by ||
    settings.default_signed_by ||
    certificate.holder_name ||
    "-";

  // Row 2: has been signed by
  {
    const { topY } = drawRowBox(40, false);
    page1.drawText("2.", { x: labelX, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText("has been signed by", { x: labelX + 18, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("a été signé par"), { x: labelX + 18, y: topY - 24, size: 8, font: fontRegular, color: muted });
    page1.drawText("ha sido firmado por", { x: labelX + 18, y: topY - 33, size: 8, font: fontRegular, color: muted });

    const lines = wrapText(signerText, fontRegular, 9.5, valueMaxW);
    lines.slice(0, 2).forEach((ln, i) => {
      page1.drawText(ln, {
        x: valueX,
        y: topY - 19 - i * 11,
        size: 9.5,
        font: fontRegular,
        color: black,
      });
    });
  }

  const capacityText =
    certificate.capacity || settings.default_capacity || "-";

  // Row 3: acting in the capacity of
  {
    const { topY } = drawRowBox(40, false);
    page1.drawText("3.", { x: labelX, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText("acting in the capacity of", { x: labelX + 18, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("agissant en qualité de"), { x: labelX + 18, y: topY - 24, size: 8, font: fontRegular, color: muted });
    page1.drawText("quien actúa en calidad de", { x: labelX + 18, y: topY - 33, size: 8, font: fontRegular, color: muted });

    const lines = wrapText(capacityText, fontRegular, 9.5, valueMaxW);
    lines.slice(0, 2).forEach((ln, i) => {
      page1.drawText(ln, {
        x: valueX,
        y: topY - 19 - i * 11,
        size: 9.5,
        font: fontRegular,
        color: black,
      });
    });
  }

  const sealText =
    certificate.seal_stamp || settings.default_seal_stamp || "-";

  // Row 4: Bears the seal / stamp of
  {
    const { topY } = drawRowBox(40, false);
    page1.drawText("4.", { x: labelX, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText("Bears the seal / stamp of", { x: labelX + 18, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("est revêtu du sceau / timbre de"), { x: labelX + 18, y: topY - 24, size: 8, font: fontRegular, color: muted });
    page1.drawText("y está revestido del sello / timbre de", { x: labelX + 18, y: topY - 33, size: 8, font: fontRegular, color: muted });

    const lines = wrapText(sealText, fontRegular, 9.5, valueMaxW);
    lines.slice(0, 2).forEach((ln, i) => {
      page1.drawText(ln, {
        x: valueX,
        y: topY - 19 - i * 11,
        size: 9.5,
        font: fontRegular,
        color: black,
      });
    });
  }

  // Sub-banner: Certificate
  {
    const { topY } = drawRowBox(32, false);
    drawCentered("Certificate", topY - 14, fontBold, 9.5, black);
    drawCentered(
      sanitizeWinAnsi("Attesté / Certificado"),
      topY - 25,
      fontRegular,
      7.5,
      muted
    );
  }

  const placeText = certificate.issued_at || settings.default_place || "-";
  const dateFormatted = formatSlashDate(certificate.issue_date);

  // Row 5 & 6: at | the
  {
    const { topY, bottomY } = drawRowBox(34, false);
    page1.drawLine({
      start: { x: midX, y: topY },
      end: { x: midX, y: bottomY },
      thickness: 0.75,
      color: borderGray,
    });
    page1.drawText("5.", { x: labelX, y: topY - 14, size: 10, font: fontBold, color: black });
    page1.drawText("at", { x: labelX + 18, y: topY - 14, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("à / en"), { x: labelX + 18, y: topY - 25, size: 8, font: fontRegular, color: muted });
    page1.drawText(sanitizeWinAnsi(placeText), {
      x: labelX + 64,
      y: topY - 17,
      size: 9.5,
      font: fontRegular,
      color: black,
    });

    page1.drawText("6.", { x: midX + 10, y: topY - 14, size: 10, font: fontBold, color: black });
    page1.drawText("the", { x: midX + 26, y: topY - 14, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("le / el día"), { x: midX + 26, y: topY - 25, size: 8, font: fontRegular, color: muted });
    page1.drawText(sanitizeWinAnsi(dateFormatted), {
      x: midX + 62,
      y: topY - 16,
      size: 9.5,
      font: fontRegular,
      color: black,
    });
  }

  // Row 7: by
  {
    const { topY } = drawRowBox(34, false);
    page1.drawText("7.", { x: labelX, y: topY - 14, size: 10, font: fontBold, color: black });
    page1.drawText("by", { x: labelX + 18, y: topY - 14, size: 10, font: fontBold, color: black });
    page1.drawText("par / por", { x: labelX + 18, y: topY - 25, size: 8, font: fontRegular, color: muted });
    const authLines = wrapText(
      certificate.issuing_authority,
      fontRegular,
      9.5,
      tableX + tableW - 210 - 10
    );
    authLines.slice(0, 2).forEach((ln, idx) => {
      page1.drawText(ln, {
        x: 210,
        y: topY - 16 - idx * 11,
        size: 9.5,
        font: fontRegular,
        color: black,
      });
    });
  }

  // Row 8: N°
  {
    const { topY } = drawRowBox(38, false);
    page1.drawText("8.", { x: labelX, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("N°"), { x: labelX + 18, y: topY - 13, size: 10, font: fontBold, color: black });
    page1.drawText(sanitizeWinAnsi("sous n°"), { x: labelX + 18, y: topY - 24, size: 8, font: fontRegular, color: muted });
    page1.drawText(sanitizeWinAnsi("bajo el número"), { x: labelX + 18, y: topY - 33, size: 8, font: fontRegular, color: muted });

    page1.drawText(sanitizeWinAnsi(certificate.apostille_number), {
      x: 210,
      y: topY - 17,
      size: 10,
      font: fontRegular,
      color: black,
    });
  }

  // Row 9 & 10: Seal / stamp | Signature (with uploaded signature image!)
  {
    const { topY, bottomY } = drawRowBox(54, false);
    page1.drawLine({
      start: { x: midX, y: topY },
      end: { x: midX, y: bottomY },
      thickness: 0.75,
      color: borderGray,
    });

    page1.drawText("9.", { x: labelX, y: topY - 15, size: 10, font: fontBold, color: black });
    page1.drawText("Seal / stamp:", { x: labelX + 18, y: topY - 15, size: 10, font: fontBold, color: black });
    page1.drawText("Sceau / timbre:", { x: labelX + 18, y: topY - 27, size: 8, font: fontRegular, color: muted });
    page1.drawText("Sello / timbre:", { x: labelX + 18, y: topY - 37, size: 8, font: fontRegular, color: muted });

    page1.drawText("10.", { x: midX + 10, y: topY - 15, size: 10, font: fontBold, color: black });
    page1.drawText("Signature:", { x: midX + 28, y: topY - 15, size: 10, font: fontBold, color: black });
    page1.drawText("Signature :", { x: midX + 28, y: topY - 27, size: 8, font: fontRegular, color: muted });
    page1.drawText("Firma:", { x: midX + 28, y: topY - 37, size: 8, font: fontRegular, color: muted });

    if (signatureImage) {
      const maxSigW = 76;
      const maxSigH = 42;
      const dims = signatureImage.scaleToFit(maxSigW, maxSigH);
      page1.drawImage(signatureImage, {
        x: midX + 86 + (maxSigW - dims.width) / 2,
        y: bottomY + (54 - dims.height) / 2,
        width: dims.width,
        height: dims.height,
      });
    }
  }

  // Disclaimers & Dotted Lines below table
  const drawDottedDivider = (y: number) => {
    page1.drawLine({
      start: { x: 112, y },
      end: { x: 483, y },
      thickness: 0.8,
      dashArray: [2, 3],
      color: muted,
    });
  };

  drawCentered(
    "This Apostille only certifies the authenticity of the signature and the capacity of the person who has signed the public document, and, where appropriate, the identity of the seal",
    252,
    fontItalic,
    6.4,
    black
  );
  drawCentered(
    "or stamp which the public document bears.",
    243,
    fontItalic,
    6.4,
    black
  );
  drawCentered(
    "This Apostille does not certify the content of the document for which it was issued.",
    231,
    fontItalic,
    6.4,
    black
  );

  drawDottedDivider(212);

  drawCentered(
    sanitizeWinAnsi(
      "Cette Apostille atteste uniquement la véracité de la signature, la qualité en laquelle le signataire de l'acte a agi et, le cas échéant,"
    ),
    194,
    fontItalic,
    6.4,
    black
  );
  drawCentered(
    sanitizeWinAnsi(
      "l'identité du sceau ou timbre dont cet acte public est revêtu."
    ),
    185,
    fontItalic,
    6.4,
    black
  );
  drawCentered(
    sanitizeWinAnsi(
      "Cette Apostille ne certifie pas le contenu de l'acte pour lequel elle a été émise."
    ),
    173,
    fontItalic,
    6.4,
    black
  );

  drawDottedDivider(154);

  drawCentered(
    sanitizeWinAnsi(
      "Esta Apostilla certifica únicamente la autenticidad de la firma, la calidad en que el signatario del documento haya actuado y, en su caso,"
    ),
    136,
    fontItalic,
    6.4,
    black
  );
  drawCentered(
    sanitizeWinAnsi(
      "la identidad del sello o timbre del que el documento público esté revestido."
    ),
    127,
    fontItalic,
    6.4,
    black
  );
  drawCentered(
    sanitizeWinAnsi(
      "Esta Apostilla no certifica el contenido del documento para el cual se expidió."
    ),
    115,
    fontItalic,
    6.4,
    black
  );

  // Page 1 QR Code (bottom-left margin cleanly clear of centered disclaimer lines)
  page1.drawImage(qrImage, {
    x: 38,
    y: 146,
    width: 56,
    height: 56,
  });

  // ===========================================================================
  // PAGE 2 — Certification of True Copy / Company Attachment + Signature + QR
  // ===========================================================================
  const page2 = pdfDoc.addPage([595.28, 841.89]);
  const boxX = 118;
  const boxY = 390;
  const boxW = 359;
  const boxH = 330;

  page2.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    borderColor: borderGray,
    borderWidth: 0.75,
  });

  const p2Title = "Notarial Certification of True Copy";
  const p2TitleW = fontBold.widthOfTextAtSize(p2Title, 11.5);
  page2.drawText(p2Title, {
    x: boxX + (boxW - p2TitleW) / 2,
    y: boxY + boxH - 30,
    size: 11.5,
    font: fontBold,
    color: black,
  });

  let y2 = boxY + boxH - 54;
  const textX = boxX + 12;
  const textMaxW = boxW - 24;
  const bodySize = 8.4;
  const lineStep = 11;

  const drawParagraph = (text: string) => {
    const lines = wrapText(text, fontRegular, bodySize, textMaxW);
    for (const ln of lines) {
      page2.drawText(ln, {
        x: textX,
        y: y2,
        size: bodySize,
        font: fontRegular,
        color: black,
      });
      y2 -= lineStep;
    }
    y2 -= 6;
  };

  const certifierName =
    certificate.signed_by ||
    settings.default_signed_by ||
    certificate.issuing_authority;
  const certifierCap =
    certificate.capacity || settings.default_capacity || "Notary Public";
  const notaryIdVal = certificate.notary_id || settings.default_notary_id;

  const idClause = notaryIdVal
    ? ` holding Notary ID No. ${notaryIdVal}`
    : "";

  drawParagraph(
    `I, the undersigned, ${certifierName}, a duly appointed ${certifierCap}${idClause}, hereby certify that:`
  );

  if (certificate.holder_name || certificate.document_type) {
    const entityParts = [
      certificate.holder_name ? `Entity / Company: ${certificate.holder_name}` : null,
      certificate.document_type ? `Document: ${certificate.document_type}` : null,
      `Certificate No.: ${certificate.apostille_number}`,
    ]
      .filter(Boolean)
      .join(" | ");
    drawParagraph(entityParts);
  } else {
    drawParagraph(`Certificate Reference No.: ${certificate.apostille_number}`);
  }

  drawParagraph(
    "The individual who presented the original document has been reliably identified through a valid government-issued identification document. Based on this verification, I confirm that, to the best of my ability, the attached document is a true, complete, and unaltered copy of the original."
  );

  drawParagraph(
    "To the best of my professional judgment, the content has been reviewed for consistency and accuracy, and the original has been examined and controlled through the appropriate channels or authorities, where applicable."
  );

  drawParagraph(
    `The foregoing document was acknowledged before me on ${dateFormatted}`
  );

  // Signature block on bottom-left inside Page 2 box
  const sigLabelY = boxY + 56;
  if (signatureImage) {
    const dims = signatureImage.scaleToFit(120, 40);
    page2.drawImage(signatureImage, {
      x: textX,
      y: sigLabelY + 12,
      width: dims.width,
      height: dims.height,
    });
  }

  page2.drawText(
    sanitizeWinAnsi(`${certifierName} - ${certifierCap}`),
    {
      x: textX,
      y: sigLabelY,
      size: 8.5,
      font: fontRegular,
      color: black,
    }
  );

  // QR Code on bottom-right inside Page 2 box
  page2.drawImage(qrImage, {
    x: boxX + boxW - 66,
    y: boxY + 14,
    width: 54,
    height: 54,
  });

  return await pdfDoc.save();
}
