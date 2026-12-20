/**
 * Demo data for trying the app: a vegetable & fruit wholesaler ("მწვანე კალათა")
 * with ~24 clients, ~55 products and ~220 invoices in the current year.
 *
 * Deterministic (seeded PRNG): the same seed and `today` always give the same data,
 * so tests and screenshots are stable. Patterns are built in on purpose so the
 * dashboard (and later analytics) have something real to find:
 * - a few "driver" clients buy weekly, regulars monthly, some only once;
 * - products are seasonal (strawberries in summer, citrus in winter);
 * - products come in baskets that are bought together (salad, soup, herbs…);
 * - big regular clients often get 5–10% discount.
 */

import { discountTetri, invoiceNumber, lineTotalTetri } from "./invoice";
import { MAX_INVOICE_LINES } from "./invoiceLayout";
import { addDays } from "./calendar";

type Party = {
  id: string; kind: "company" | "person"; name: string; code: string;
  address: string; phone: string; email: string; iban: string; createdAt?: string;
};
type Product = { id: string; name: string; unit: string; price: string; createdAt?: string };
type Line = { name: string; unit: string; qty: string; price: string };
type Invoice = {
  number: string; date: string; seller: Party; buyer: Party; lines: Line[];
  totalTetri: number; discountPct?: number; subtotalTetri?: number; note: string; paidOn?: string;
  status?: "draft"; cancelledOn?: string; cancelReason?: string;
};
export type DemoData = {
  seller: Party; customers: Party[]; products: Product[]; invoices: Invoice[]; counter: number;
};

/** mulberry32: tiny fast seeded PRNG, good enough for demo data. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`;
const parse = (s: string) => s.split("-").map(Number) as [number, number, number];
const dayNumber = (s: string) => {
  const [y, m, d] = parse(s);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};
const fromDayNumber = (n: number) => {
  const d = new Date(n * 86_400_000);
  return iso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

/** Georgian IBAN with a correct mod-97 check: GE + check + bank + 16 digits. */
export function makeIban(bank: string, account16: string): string {
  const moved = `${bank}${account16}GE00`.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0;
  for (const d of moved) r = (r * 10 + Number(d)) % 97;
  return `GE${pad(98 - r)}${bank}${account16}`;
}

// [name, unit, price ₾, basket, season months (1–12, empty = all year), popularity]
type P = [string, string, string, string, number[], number];
const PRODUCTS: P[] = [
  ["პომიდორი", "კგ", "4.50", "salad", [], 10],
  ["კიტრი", "კგ", "3.20", "salad", [], 9],
  ["ბულგარული წიწაკა", "კგ", "5.80", "salad", [], 6],
  ["ცხარე წიწაკა", "კგ", "7.00", "salad", [], 3],
  ["წითელი ხახვი", "კგ", "2.40", "salad", [], 6],
  ["ხახვი", "კგ", "1.60", "soup", [], 9],
  ["ნიორი", "კგ", "9.50", "soup", [], 7],
  ["კარტოფილი", "კგ", "1.30", "soup", [], 10],
  ["სტაფილო", "კგ", "1.80", "soup", [], 8],
  ["ჭარხალი", "კგ", "1.70", "soup", [], 5],
  ["კომბოსტო", "კგ", "1.20", "soup", [], 6],
  ["ყვავილოვანი კომბოსტო", "კგ", "4.20", "soup", [], 3],
  ["ბროკოლი", "კგ", "6.50", "soup", [], 3],
  ["ბადრიჯანი", "კგ", "3.90", "summer", [6, 7, 8, 9, 10], 6],
  ["ყაბაყი", "კგ", "2.80", "summer", [5, 6, 7, 8, 9], 5],
  ["მწვანე ლობიო", "კგ", "6.00", "summer", [6, 7, 8, 9], 4],
  ["სიმინდი", "ც", "1.20", "summer", [7, 8, 9], 4],
  ["ოხრახუში", "კონა", "0.80", "herbs", [], 8],
  ["ქინძი", "კონა", "0.80", "herbs", [], 9],
  ["კამა", "კონა", "0.80", "herbs", [], 7],
  ["რეჰანი", "კონა", "1.00", "herbs", [], 6],
  ["ტარხუნა", "კონა", "1.20", "herbs", [], 4],
  ["პიტნა", "კონა", "1.00", "herbs", [], 4],
  ["მწვანე ხახვი", "კონა", "0.70", "herbs", [], 6],
  ["ისპანახი", "კგ", "5.50", "herbs", [3, 4, 5, 6, 9, 10], 4],
  ["სალათის ფოთოლი", "ც", "2.00", "salad", [], 5],
  ["ჯონჯოლი", "კგ", "12.00", "pickles", [4, 5, 6], 2],
  ["მჟავე კიტრი", "კგ", "6.50", "pickles", [], 3],
  ["მწნილი კომბოსტო", "კგ", "5.00", "pickles", [], 3],
  ["ვაშლი", "კგ", "2.50", "fruit", [], 9],
  ["მსხალი", "კგ", "3.80", "fruit", [8, 9, 10, 11, 12], 5],
  ["ბანანი", "კგ", "4.20", "fruit", [], 7],
  ["მანდარინი", "კგ", "2.20", "winter", [11, 12, 1, 2], 9],
  ["ფორთოხალი", "კგ", "3.50", "winter", [11, 12, 1, 2, 3], 7],
  ["ლიმონი", "კგ", "5.50", "winter", [], 6],
  ["გრეიპფრუტი", "კგ", "4.80", "winter", [12, 1, 2, 3], 3],
  ["ხურმა", "კგ", "3.00", "winter", [10, 11, 12], 5],
  ["ბროწეული", "კგ", "6.00", "winter", [10, 11, 12], 5],
  ["კივი", "კგ", "5.20", "winter", [11, 12, 1, 2, 3], 4],
  ["მარწყვი", "კგ", "9.00", "berries", [5, 6, 7], 8],
  ["ჟოლო", "კგ", "16.00", "berries", [6, 7, 8], 4],
  ["მაყვალი", "კგ", "14.00", "berries", [7, 8, 9], 3],
  ["ალუბალი", "კგ", "8.00", "berries", [6, 7], 4],
  ["ბალი", "კგ", "9.50", "berries", [5, 6, 7], 5],
  ["ატამი", "კგ", "5.50", "summer-fruit", [7, 8, 9], 7],
  ["გარგარი", "კგ", "6.00", "summer-fruit", [6, 7], 5],
  ["ქლიავი", "კგ", "4.00", "summer-fruit", [7, 8, 9], 5],
  ["ყურძენი", "კგ", "5.00", "summer-fruit", [8, 9, 10], 7],
  ["საზამთრო", "კგ", "1.10", "summer-fruit", [6, 7, 8], 8],
  ["ნესვი", "კგ", "2.50", "summer-fruit", [7, 8, 9], 5],
  ["ლეღვი", "კგ", "10.00", "summer-fruit", [8, 9], 3],
  ["კაკალი", "კგ", "22.00", "nuts", [], 5],
  ["თხილი", "კგ", "18.00", "nuts", [], 4],
  ["ნუში", "კგ", "28.00", "nuts", [], 2],
  ["სოკო (შამპინიონი)", "კგ", "8.50", "soup", [], 5],
];

// Which baskets each kind of client tends to buy from (weights).
const BASKETS_BY_TYPE: Record<string, Record<string, number>> = {
  restaurant: { salad: 5, soup: 4, herbs: 5, pickles: 1, nuts: 2, fruit: 1 },
  cafe: { fruit: 4, berries: 3, "summer-fruit": 3, winter: 2, salad: 2, herbs: 1 },
  hotel: { fruit: 3, salad: 3, soup: 2, herbs: 2, winter: 2, "summer-fruit": 2, berries: 1 },
  market: { salad: 3, soup: 3, fruit: 3, winter: 2, "summer-fruit": 3, berries: 2, summer: 2, herbs: 2 },
  school: { soup: 4, fruit: 4, winter: 2, salad: 1 },
  person: { salad: 3, fruit: 3, herbs: 2, "summer-fruit": 2, berries: 1, winter: 1, soup: 1 },
};
// Baskets that are bought together on the same invoice.
const PAIRS: Record<string, string> = { salad: "herbs", soup: "herbs", berries: "summer-fruit", winter: "fruit" };

// [name, kind, type, invoices/month, joined (month 1–12, day), discount %]
type C = [string, "company" | "person", string, number, [number, number], number];
const CLIENTS: C[] = [
  ["რესტორანი „ძველი თბილისი“", "company", "restaurant", 5, [1, 8], 10],
  ["შპს „ფუნიკულიორი ფუდ“", "company", "restaurant", 4, [1, 15], 10],
  ["სასტუმრო „ნარიყალა“", "company", "hotel", 3.5, [2, 3], 5],
  ["მარკეტი „ორი ნაბიჯი“", "company", "market", 3, [1, 20], 5],
  ["კაფე „ლიმონათი“", "company", "cafe", 2, [3, 1], 0],
  ["შპს „მთაწმინდის სამზარეულო“", "company", "restaurant", 2.5, [2, 18], 5],
  ["საბავშვო ბაღი №42", "company", "school", 2, [1, 10], 0],
  ["სკოლა „ახალი თაობა“", "company", "school", 1.5, [9, 1], 0],
  ["კაფე „მზიანი ეზო“", "company", "cafe", 1.5, [4, 12], 0],
  ["სუპერმარკეტი „ყოველდღე“", "company", "market", 2, [5, 6], 5],
  ["რესტორანი „ტერასა“", "company", "restaurant", 2, [5, 20], 5],
  ["სასტუმრო „ბათუმი ბრიზი“", "company", "hotel", 1.5, [6, 1], 0],
  ["შპს „გემრიელი ქალაქი“", "company", "restaurant", 1, [7, 9], 0],
  ["კაფე „ჩაის სახლი“", "company", "cafe", 0.8, [3, 25], 0],
  ["მარკეტი „სოფლის ბაზარი“", "company", "market", 1, [8, 14], 0],
  ["შპს „კვების კომბინატი“", "company", "school", 1, [10, 2], 5],
  ["ნინო ბერიძე", "person", "person", 0.6, [2, 11], 0],
  ["გიორგი კაპანაძე", "person", "person", 0.5, [4, 4], 0],
  ["თამარ ლომიძე", "person", "person", 0.4, [6, 22], 0],
  ["დავით მაისურაძე", "person", "person", 0.3, [3, 30], 0],
  ["ანა გელაშვილი", "person", "person", 0, [5, 15], 0], // one-off buyer
  ["ლევან ჭავჭავაძე", "person", "person", 0, [7, 2], 0], // one-off buyer
  ["მარიამ წიკლაური", "person", "person", 0, [9, 19], 0], // one-off buyer
  ["ლუკა ბაქრაძე", "person", "person", 0.5, [11, 5], 0],
];

// Tunes the yearly total to ~220 invoices while keeping the relative client mix.
const VISIT_SCALE = 0.64;

const STREETS = ["რუსთაველის გამზ.", "ჭავჭავაძის გამზ.", "აღმაშენებლის გამზ.", "პეკინის ქ.", "ვაჟა-ფშაველას გამზ.", "წერეთლის გამზ.", "კოსტავას ქ.", "მელიქიშვილის ქ."];

/** Builds the demo dataset for the year of `today`, with invoices up to `today`. */
export function generateDemoData(today: string, seed = 42): DemoData {
  const r = rng(seed);
  const int = (min: number, max: number) => min + Math.floor(r() * (max - min + 1));
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const weighted = <T,>(xs: readonly T[], w: (x: T) => number): T => {
    const total = xs.reduce((s, x) => s + w(x), 0);
    let t = r() * total;
    for (const x of xs) if ((t -= w(x)) < 0) return x;
    return xs[xs.length - 1];
  };
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join("");
  const id = () => `demo-${digits(12)}`;

  const [year] = parse(today);
  const start = dayNumber(iso(year, 0, 1));
  const end = dayNumber(today);
  const clampDate = (m: number, d: number) => fromDayNumber(Math.min(dayNumber(iso(year, m - 1, d)), end));

  const seller: Party = {
    id: "demo-seller", kind: "company", name: "შპს „მწვანე კალათა“", code: "405123456",
    address: "თბილისი, ლილოს ბაზრის ქ. 7", phone: "+995 555 12 34 56", email: "info@mwvanekalata.example",
    iban: makeIban("TB", "7012345678901234"),
  };

  // Products join over the year: most from day one, some added later (new items).
  const products: Product[] = PRODUCTS.map(([name, unit, price], i) => ({
    id: id(), name, unit, price,
    createdAt: i < 40 ? iso(year, 0, 2) : clampDate(int(2, 10), int(1, 28)),
  }));
  const meta = new Map(PRODUCTS.map(([name, , , basket, season, pop]) => [name, { basket, season, pop }]));

  const usedCodes = new Set<string>();
  const uniqueCode = (len: number) => {
    let c = "";
    do c = String(int(1, 9)) + digits(len - 1);
    while (usedCodes.has(c));
    usedCodes.add(c);
    return c;
  };
  const customers: Party[] = CLIENTS.map(([name, kind, , , [m, d]]) => ({
    id: id(), kind, name, code: uniqueCode(kind === "company" ? 9 : 11),
    address: `თბილისი, ${pick(STREETS)} ${int(1, 120)}`,
    phone: `+995 5${int(50, 99)} ${pad(int(0, 99))} ${pad(int(0, 99))} ${pad(int(0, 99))}`,
    email: "", iban: "", createdAt: clampDate(m, d),
  }));

  // Invoice dates per client: first purchase on the join day, then ~Poisson visits.
  type Draft = { date: string; c: number };
  const drafts: Draft[] = [];
  CLIENTS.forEach(([, , , perMonth], c) => {
    const joined = dayNumber(customers[c].createdAt!);
    if (joined > end) return;
    drafts.push({ date: customers[c].createdAt!, c });
    if (perMonth === 0) return;
    const gap = 30 / (perMonth * VISIT_SCALE);
    for (let day = joined + gap * (0.5 + r()); day <= end; day += gap * (0.5 + r())) {
      const dn = Math.floor(day);
      const weekday = new Date(dn * 86_400_000).getUTCDay();
      drafts.push({ date: fromDayNumber(weekday === 0 ? dn + 1 : dn), c }); // no Sunday deliveries
    }
  });
  drafts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.c - b.c));

  const invoices: Invoice[] = [];
  let counter = 0;
  for (const { date, c } of drafts) {
    if (dayNumber(date) > end || dayNumber(date) < start) continue;
    const [, , type, , , disc] = CLIENTS[c];
    const month = parse(date)[1];
    const available = products.filter((p) => {
      const m = meta.get(p.name)!;
      return p.createdAt! <= date && (m.season.length === 0 || m.season.includes(month));
    });
    const baskets = BASKETS_BY_TYPE[type];
    const main = weighted(Object.keys(baskets), (b) => baskets[b]);
    const chosen = new Set([main]);
    if (PAIRS[main] && r() < 0.7) chosen.add(PAIRS[main]);
    if (r() < 0.35) chosen.add(weighted(Object.keys(baskets), (b) => baskets[b]));

    // ~4% of business orders are big restocks from the whole range: 2-page invoices, half of them at the 40-line maximum.
    const restock = type !== "person" && r() < 0.04;
    const pool = restock ? products.filter((p) => p.createdAt! <= date) : available.filter((p) => chosen.has(meta.get(p.name)!.basket));
    const nLines = Math.min(pool.length, MAX_INVOICE_LINES, restock ? (r() < 0.5 ? MAX_INVOICE_LINES : int(12, 30)) : type === "person" ? int(1, 4) : int(3, 8));
    const picked = new Set<Product>();
    while (picked.size < nLines) picked.add(weighted(pool, (p) => meta.get(p.name)!.pop));
    if (picked.size === 0) continue;

    const big = type !== "person";
    const lines: Line[] = [...picked].map((p) => {
      const q = p.unit === "კგ"
        ? (big ? int(5, 60) : int(1, 6)) + (r() < 0.4 ? 0.5 : 0)
        : big ? int(5, 40) : int(1, 5);
      return { name: p.name, unit: p.unit, qty: String(q).replace(".", ","), price: p.price };
    });
    const subtotal = lines.reduce((s, l) => s + (lineTotalTetri(l.qty, l.price) ?? 0), 0);
    const discountPct = disc && r() < 0.8 ? disc : 0;
    const total = subtotal - discountTetri(subtotal, discountPct);
    counter++;
    // Clients pay 3–16 days later (from the counter, so the random sequence above is unchanged);
    // the newest invoices are still waiting.
    const paidOn = addDays(date, 3 + (counter % 14));
    invoices.push({
      number: invoiceNumber(date, counter), date, seller, buyer: customers[c], lines,
      subtotalTetri: subtotal, discountPct, totalTetri: total, note: "",
      ...(paidOn <= today ? { paidOn } : {}),
    });
  }

  // Statuses (ADR-23/24), picked by position so the random sequence above is unchanged:
  // newest 3 are drafts, the 6 before them wait for payment, two older ones are cancelled.
  const n = invoices.length;
  const REASONS = ["კლიენტმა უარი თქვა შეკვეთაზე", "შეცდომით მითითებული რაოდენობა"];
  invoices.forEach((inv, k) => {
    if (k >= n - 3) {
      delete inv.paidOn;
      inv.status = "draft";
    } else if (k >= n - 9) delete inv.paidOn;
    else if (k === Math.floor(n * 0.55) || k === Math.floor(n * 0.82)) {
      delete inv.paidOn;
      inv.cancelledOn = addDays(inv.date, 1);
      inv.cancelReason = REASONS[k === Math.floor(n * 0.55) ? 0 : 1];
    }
  });

  return { seller, customers, products, invoices: invoices.reverse(), counter };
}
