import { describe, expect, it } from "vitest";
import { generateDemoData } from "./demoData";
import { gmailUrl, invoiceEmail, mailtoUrl } from "./sendInvoice";

const inv = generateDemoData("2026-12-11").invoices[0];

describe("send to client", () => {
  const e = invoiceEmail(inv, " client@example.ge ");
  it("names the invoice, amount and seller", () => {
    expect(e.to).toBe("client@example.ge");
    expect(e.subject).toBe(`ინვოისი № ${inv.number} — ${inv.seller.name}`);
    expect(e.body).toContain("₾");
    expect(e.body.endsWith(inv.seller.name)).toBe(true);
  });
  it("Gmail link round-trips every field", () => {
    const u = new URL(gmailUrl(e));
    expect(u.host).toBe("mail.google.com");
    expect([u.searchParams.get("to"), u.searchParams.get("su"), u.searchParams.get("body")]).toEqual([e.to, e.subject, e.body]);
  });
  it("mailto link: spaces as %20, never +", () => {
    const u = mailtoUrl(invoiceEmail({ ...inv, seller: { ...inv.seller, name: "A + B & C" } }, "a@b.ge"));
    expect(u.startsWith("mailto:a@b.ge?subject=")).toBe(true);
    expect(u).not.toContain("+");
    expect(decodeURIComponent(u.split("body=")[1]).endsWith("A + B & C")).toBe(true);
  });
});
