import type { Invoice } from "../app/store";
import { formatTetri } from "./invoice";

/**
 * "Send to client" (ADR-29): a ready e-mail in Gmail or the default mail app. A web page can't attach
 * the PDF (the print dialog saves it straight to disk), so the user attaches the file they just saved.
 * The text is Georgian, like the invoice sheet.
 */
export type InvoiceEmail = { to: string; subject: string; body: string };

const dots = (iso: string) => iso.split("-").reverse().join(".");

export function invoiceEmail(inv: Invoice, to: string): InvoiceEmail {
  const s = inv.seller;
  return {
    to: to.trim(),
    subject: `ინვოისი № ${inv.number} — ${s.name}`,
    body: [
      "გამარჯობა,",
      "",
      `გიგზავნით ინვოისს № ${inv.number}, ${dots(inv.date)}.`,
      `გადასახდელი: ${formatTetri(inv.totalTetri)} ₾`,
      ...(s.iban ? [`ანგარიში: ${s.iban}`] : []),
      "",
      "ინვოისი თან ერთვის PDF ფაილად.",
      "",
      "პატივისცემით,",
      s.name,
    ].join("\r\n"),
  };
}

// encodeURIComponent, not URLSearchParams: mail apps read "+" as a plus sign, not a space.
const q = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");

export const gmailUrl = (e: InvoiceEmail) => `https://mail.google.com/mail/?view=cm&fs=1&${q({ to: e.to, su: e.subject, body: e.body })}`;

export const mailtoUrl = (e: InvoiceEmail) => `mailto:${e.to.split("@").map(encodeURIComponent).join("@")}?${q({ subject: e.subject, body: e.body })}`;
