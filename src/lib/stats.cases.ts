/**
 * Test cases for stats.ts on one small fixture. Used by the Vitest suite and the /tests page.
 * STATS_CASES: [id, expected string]; STATS_ACTUAL[id]() produces the actual string.
 */
import type { Data, Invoice, Party } from "../app/store";
import { activity, allocateTetri, extremes, firstInvoiceDate, isoWeek, kpis, monthlySeries, newCustomersByMonth, newProductsByMonth, quarterOf, revenueTree, topCustomers, topProducts, weeklySeries, type TreeNode } from "./stats";

export const STATS_TODAY = "2027-01-05"; // Tuesday, ISO 2027-W01

const party = (id: string, name: string, code: string, createdAt?: string): Party => ({ id, kind: "company", name, code, address: "", phone: "", email: "", iban: "", createdAt });
const A = party("a", "A", "A1", "2026-10-01");
const B = party("b", "B", "B2"); // no createdAt: first invoice 2026-12-14
const C = party("c", "C", "C3"); // no createdAt: first invoice 2027-01-02
const D = party("d", "D", "D4"); // no createdAt, no invoice: unknown

const inv = (number: string, date: string, buyer: Party, lines: [string, string][], totalTetri: number): Invoice => ({
  number, date, seller: A, buyer, totalTetri, note: "", lines: lines.map(([name, price]) => ({ name, unit: "", qty: "1", price })),
});

export const STATS_DATA: Data = {
  seller: null,
  counter: 5,
  customers: [A, B, C, D],
  products: [
    { id: "p1", name: "Design", unit: "", price: "100", createdAt: "2026-09-20" },
    { id: "p2", name: "Hosting", unit: "", price: "20" }, // first invoice 2026-12-14
    { id: "p3", name: "Consulting", unit: "", price: "10" }, // first invoice 2027-01-04
    { id: "p4", name: "Unused", unit: "", price: "1" }, // unknown
  ],
  invoices: [
    inv("N1", "2026-10-05", A, [["Design", "100"]], 10000),
    inv("N2", "2026-12-14", B, [["Design", "100"], ["Hosting", "20"]], 12000), // Design line = 10000, Hosting = 2000 (qty 1)
    inv("N3", "2026-12-30", A, [["Hosting", "30"]], 3000),
    inv("N4", "2027-01-02", C, [["Design", "200"]], 20000),
    inv("N5", "2027-01-04", A, [["Consulting", "10"]], 1000),
  ],
};
const I = STATS_DATA.invoices;

// lines 10 + 20 with a 10% discount: total 27,00; a cancelled and a draft invoice must not count
const D1 = inv("D1", "2027-01-04", A, [["Alpha", "10"], ["Beta", "20"]], 2700);
const D2 = { ...inv("D2", "2027-01-04", A, [["Alpha", "10"]], 1000), cancelledOn: "2027-01-05" };
const D3 = { ...inv("D3", "2027-01-04", A, [["Alpha", "10"]], 1000), status: "draft" as const };
// remainder: 100 tetri over three equal lines = 34 / 33 / 33
const D4 = inv("D4", "2027-01-04", A, [["X", "1"], ["Y", "1"], ["Z", "1"]], 100);
const prod = (invs: Invoice[]) => topProducts(invs, 9).map((p) => `${p.name}:${p.totalTetri}`).join(" ");

const treeStr = (nodes: TreeNode[]): string =>
  nodes.map((n) => `${n.key}:${n.totalTetri}/${n.count}${n.children.length ? `(${treeStr(n.children)})` : ""}`).join(" ");
const seriesStr = (s: { start: string; totalTetri: number }[]) => s.map((p) => `${p.start}=${p.totalTetri}`).join(" ");
const mc = (s: { year: number; month0: number; count: number }[]) => s.map((m) => `${m.year}-${m.month0 + 1}=${m.count}`).join(" ");
const w = (iso: string) => { const x = isoWeek(iso); return `${x.year}-W${x.week} ${x.start}..${x.end}`; };

export const STATS_ACTUAL: Record<string, () => string> = {
  "isoWeek 2026-12-28 (Mon, week 53)": () => w("2026-12-28"),
  "isoWeek 2027-01-03 (Sun, still 2026-W53)": () => w("2027-01-03"),
  "isoWeek 2027-01-04": () => w("2027-01-04"),
  "isoWeek 2024-12-30 belongs to 2025-W01": () => w("2024-12-30"),
  "isoWeek 2021-01-03 belongs to 2020-W53": () => w("2021-01-03"),
  "isoWeek 2026-03-15 (Sun)": () => w("2026-03-15"),
  "quarters Jan/Mar/Apr/Sep/Oct/Dec": () => [0, 2, 3, 8, 9, 11].map((m) => quarterOf(m)).join(","),
  "revenueTree (a week across two months is split)": () => treeStr(revenueTree(I)),
  "revenueTree: days shown for a split week": () =>
    revenueTree([I[2], I[3]]).map((y) => y.children[0].children[0].children[0]).map((n) => `${n.start}..${n.end} W${n.isoWeek}`).join(" | "),
  "revenueTree empty": () => String(revenueTree([]).length),
  "weeklySeries 4 weeks, zero week included": () => seriesStr(weeklySeries(I, STATS_TODAY, 4)),
  "weeklySeries week labels": () => weeklySeries(I, STATS_TODAY, 3).map((p) => `${p.isoYear}-W${p.isoWeek}`).join(" "),
  "monthlySeries 4 months": () => seriesStr(monthlySeries(I, STATS_TODAY, 4)),
  "monthlySeries across year boundary ends": () => monthlySeries(I, STATS_TODAY, 3).map((p) => p.end).join(" "),
  "extremes weekly (4 weeks)": () => {
    const e = extremes(weeklySeries(I, STATS_TODAY, 4), firstInvoiceDate(I))!;
    return `high ${e.highest.start}=${e.highest.totalTetri} low ${e.lowest!.start}=${e.lowest!.totalTetri}`;
  },
  "extremes ignore periods before first invoice": () => {
    const e = extremes(monthlySeries(I, STATS_TODAY, 12), firstInvoiceDate(I))!;
    return `high ${e.highest.year}-${e.highest.month0 + 1} low ${e.lowest!.year}-${e.lowest!.month0 + 1}=${e.lowest!.totalTetri}`; // lowest is Nov, not Jan-Sep
  },
  "extremes: unfinished current week is never the lowest": () => {
    const e = extremes(weeklySeries(I, "2027-01-06", 3), "2026-12-21", "2027-01-06")!;
    return `low ${e.lowest!.start}`;
  },
  "extremes: no lowest when it would be the highest itself": () => {
    const e = extremes(weeklySeries(I, "2027-01-06", 2), "2026-12-28", "2027-01-06")!;
    return `high ${e.highest.start} low ${e.lowest}`;
  },
  "extremes without activity": () => String(extremes(weeklySeries([], STATS_TODAY, 4))),
  "new customers by month (createdAt + fallback, unknown skipped)": () => mc(newCustomersByMonth(STATS_DATA, STATS_TODAY, 4)),
  "new products by month (createdAt + fallback, unknown skipped)": () => mc(newProductsByMonth(STATS_DATA, STATS_TODAY, 5)),
  "kpis": () => JSON.stringify(kpis(STATS_DATA, STATS_TODAY)),
  "kpis change % vs a month with revenue (Oct 10000 → Nov 0)": () => String(kpis(STATS_DATA, "2026-11-20").changePct),
  "topCustomers 2": () => topCustomers(I, 2).map((c) => `${c.name}:${c.totalTetri}/${c.count}/${c.share.toFixed(3)}`).join(" "),
  "topProducts 3 (qty × price from lines)": () => topProducts(I, 3).map((p) => `${p.name}:${p.totalTetri}/${p.count}/${p.share.toFixed(3)}`).join(" "),
  "topProducts: discount split over lines, sum = invoice total": () => prod([D1]),
  "topProducts: cancelled and draft invoices are not counted": () => prod([D1, D2, D3]),
  "topProducts: leftover tetri go to the first of equal lines": () => prod([D4]),
  "topProducts: product sum equals customer sum": () => `${topProducts(I, 9).reduce((a, p) => a + p.totalTetri, 0)}=${topCustomers(I, 9).reduce((a, c) => a + c.totalTetri, 0)}`,
  "allocateTetri largest remainder, deterministic": () => `${allocateTetri(10, [1, 1, 1])} ${allocateTetri(5, [3, 1])} ${allocateTetri(7, [0, 0])}`,
  "activity newest first, limit 6": () =>
    activity(STATS_DATA, 6).map((e) => `${e.date} ${e.type} ${e.type === "invoice" ? e.number : e.name}`).join(" | "),
};

export const STATS_CASES: ReadonlyArray<readonly [string, string]> = [
  ["isoWeek 2026-12-28 (Mon, week 53)", "2026-W53 2026-12-28..2027-01-03"],
  ["isoWeek 2027-01-03 (Sun, still 2026-W53)", "2026-W53 2026-12-28..2027-01-03"],
  ["isoWeek 2027-01-04", "2027-W1 2027-01-04..2027-01-10"],
  ["isoWeek 2024-12-30 belongs to 2025-W01", "2025-W1 2024-12-30..2025-01-05"],
  ["isoWeek 2021-01-03 belongs to 2020-W53", "2020-W53 2020-12-28..2021-01-03"],
  ["isoWeek 2026-03-15 (Sun)", "2026-W11 2026-03-09..2026-03-15"],
  ["quarters Jan/Mar/Apr/Sep/Oct/Dec", "1,1,2,3,4,4"],
  ["revenueTree (a week across two months is split)", "2027:21000/2(2027-Q1:21000/2(2027-M0:21000/2(W2027-01-04:1000/1 W2027-01-01:20000/1))) 2026:25000/3(2026-Q4:25000/3(2026-M11:15000/2(W2026-12-28:3000/1 W2026-12-14:12000/1) 2026-M9:10000/1(W2026-10-05:10000/1)))"],
  ["revenueTree: days shown for a split week", "2027-01-01..2027-01-03 W53 | 2026-12-28..2026-12-31 W53"],
  ["revenueTree empty", "0"],
  ["weeklySeries 4 weeks, zero week included", "2026-12-14=12000 2026-12-21=0 2026-12-28=23000 2027-01-04=1000"],
  ["weeklySeries week labels", "2026-W52 2026-W53 2027-W1"],
  ["monthlySeries 4 months", "2026-10-01=10000 2026-11-01=0 2026-12-01=15000 2027-01-01=21000"],
  ["monthlySeries across year boundary ends", "2026-11-30 2026-12-31 2027-01-31"],
  ["extremes weekly (4 weeks)", "high 2026-12-28=23000 low 2026-12-21=0"],
  ["extremes ignore periods before first invoice", "high 2027-1 low 2026-11=0"],
  ["extremes: unfinished current week is never the lowest", "low 2026-12-21"],
  ["extremes: no lowest when it would be the highest itself", "high 2026-12-28 low null"],
  ["extremes without activity", "null"],
  ["new customers by month (createdAt + fallback, unknown skipped)", "2026-10=1 2026-11=0 2026-12=1 2027-1=1"],
  ["new products by month (createdAt + fallback, unknown skipped)", "2026-9=1 2026-10=0 2026-11=0 2026-12=1 2027-1=1"],
  ["kpis", "{\"totalTetri\":46000,\"thisMonthTetri\":21000,\"lastMonthTetri\":15000,\"changePct\":40,\"thisYearTetri\":21000,\"invoiceCount\":5,\"averageTetri\":9200,\"customerCount\":4,\"productCount\":4,\"newCustomersThisMonth\":1}"],
  ["kpis change % vs a month with revenue (Oct 10000 → Nov 0)", "-100"],
  ["topCustomers 2", "C:20000/1/0.435 A:14000/3/0.304"],
  ["topProducts 3 (qty × price from lines)", "Design:40000/3/0.870 Hosting:5000/2/0.109 Consulting:1000/1/0.022"],
  ["topProducts: discount split over lines, sum = invoice total", "Beta:1800 Alpha:900"],
  ["topProducts: cancelled and draft invoices are not counted", "Beta:1800 Alpha:900"],
  ["topProducts: leftover tetri go to the first of equal lines", "X:34 Y:33 Z:33"],
  ["topProducts: product sum equals customer sum", "46000=46000"],
  ["allocateTetri largest remainder, deterministic", "4,3,3 4,1 0,0"],
  ["activity newest first, limit 6", "2027-01-04 invoice N5 | 2027-01-04 product Consulting | 2027-01-02 invoice N4 | 2027-01-02 customer C | 2026-12-30 invoice N3 | 2026-12-14 invoice N2"],
];
