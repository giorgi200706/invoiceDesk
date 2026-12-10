import type { Invoice, Line, Party } from "@/app/store";
import { discountTetri, lineTotalTetri } from "@/lib/invoice";
import { makeIban } from "@/lib/demoData";

// Made-up parties and numbers, only for the picture on the landing page.
const seller: Party = {
  id: "s", kind: "company", name: "შპს „ალფა სტუდია“", code: "401234567",
  address: "თბილისი, რუსთაველის გამზ. 12", phone: "+995 555 00 11 22", email: "hello@example.ge",
  iban: makeIban("TB", "7012345678901234"),
};
const buyer: Party = {
  id: "b", kind: "company", name: "შპს „მწვანე ეზო“", code: "405987654",
  address: "ბათუმი, ჭავჭავაძის ქ. 5", phone: "", email: "", iban: "",
};
const lines: Line[] = [
  { name: "ლოგოს დიზაინი", unit: "პროექტი", qty: "1", price: "450" },
  { name: "ვიზიტკარტის დიზაინი", unit: "ცალი", qty: "2", price: "60" },
  { name: "ბრენდბუქის მომზადება", unit: "საათი", qty: "6", price: "45" },
  { name: "სოციალური ქსელის შაბლონები", unit: "ცალი", qty: "5", price: "30" },
];

export function sampleInvoice(): Invoice {
  const subtotalTetri = lines.reduce((s, l) => s + (lineTotalTetri(l.qty, l.price) ?? 0), 0);
  const discountPct = 10;
  return {
    number: "20261201-1",
    date: "2026-12-01",
    seller, buyer, lines, discountPct, subtotalTetri,
    totalTetri: subtotalTetri - discountTetri(subtotalTetri, discountPct),
    note: "გადახდა 5 სამუშაო დღის განმავლობაში.",
  };
}
