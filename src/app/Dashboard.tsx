"use client";

import { isDraft, isSale, statusOf, waitingTetri } from "@/lib/invoiceStatus";
import { useMemo, useState } from "react";
import type { Data } from "./store";
import { btn } from "./invoice/ui";
import { go } from "./shell/nav";
import { ka } from "../i18n/dict.ka";
import { fmt } from "../i18n/format";
import { formatDisplayDate, MONTH_NAMES, parseIso, todayIso, type CalLocale } from "../lib/calendar";
import { formatTetri } from "../lib/invoice";
import {
  activity, bestWorstChild, extremes, firstInvoiceDate, kpis, monthlySeries, newCustomersByMonth, newProductsByMonth,
  revenueTree, topCustomers, topProducts, weeklySeries, type MonthCount, type TreeNode,
} from "../lib/stats";

/** Every visible string. "{x}" parts are filled in by the component. */
export type DashboardLabels = {
  title: string;
  emptyTitle: string;
  emptyHint: string;
  emptyCta: string;
  kpiTotal: string;
  kpiThisMonth: string;
  kpiVsLastMonth: string; // shown after the % change
  kpiNoLastMonth: string;
  kpiInvoices: string;
  kpiAverage: string;
  kpiCustomers: string;
  kpiNewThisMonth: string; // "+{n} ამ თვეში"
  kpiProducts: string;
  kpiWaiting: string; // money of issued, unpaid invoices
  kpiDrafts: string;
  kpiDraftsSub: string;
  weeklyTitle: string;
  weeklyChartAria: string; // "{from} – {to}: {total}"
  bestWeek: string;
  worstWeek: string;
  noData: string;
  monthlyTitle: string;
  monthlyChartAria: string;
  bestMonth: string;
  worstMonth: string;
  invoicesCount: string; // "{n} ინვოისი"
  highest: string;
  lowest: string;
  treeTitle: string;
  treeBest: string;
  treeWorst: string;
  quarter: string; // "{n} კვარტალი"
  week: string; // "კვირა {n}"
  newCustomersTitle: string;
  newProductsTitle: string;
  newCountTip: string; // "{n} ახალი"
  topCustomersTitle: string;
  topProductsTitle: string;
  activityTitle: string;
  showMore: string;
  invoiceIssued: string; // "ინვოისი {number}"
  newCustomerEvent: string; // "ახალი კლიენტი"
  newProductEvent: string; // "ახალი პროდუქტი"
  share: string;
};

export const DASHBOARD_LABELS_KA: DashboardLabels = ka.dashboard;

const fill = fmt; // "{n}" placeholders plus "a|b|c" plural forms
const money = (tetri: number) => `${formatTetri(tetri)} ₾`;
const pct = (n: number) => String(n).replace(".", ",");

type Fmt = { locale: CalLocale; t: DashboardLabels };

const shortMonth = (locale: CalLocale, m0: number) => MONTH_NAMES[locale][m0].slice(0, 3);
function shortDate(iso: string, locale: CalLocale): string {
  const p = parseIso(iso);
  return p ? `${p.day} ${shortMonth(locale, p.month0)}` : "";
}
const range = (a: string, b: string, locale: CalLocale) => `${shortDate(a, locale)} – ${shortDate(b, locale)}`;

/* ------------------------------- bar chart -------------------------------- */

type Bar = { value: number; tip: string; xLabel: string; kind?: "high" | "low" };

const W = 360;
const H = 160;
const M = { l: 34, r: 6, t: 16, b: 20 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function BarChart({ bars, aria, fmtAxis, unitDivisor = 1 }: { bars: Bar[]; aria: string; /** null = no line there */ fmtAxis: (v: number) => string | null; unitDivisor?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)) / unitDivisor) * unitDivisor;
  const pw = W - M.l - M.r;
  const ph = H - M.t - M.b;
  const slot = pw / Math.max(1, bars.length);
  const bw = Math.min(28, slot * 0.72);
  const step = bars.length <= 12 ? 1 : Math.ceil(bars.length / 6);
  const y = (v: number) => M.t + ph - (v / max) * ph;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} className="mx-auto block h-auto w-full max-w-xl select-none">
        {[0, 0.5, 1].filter((f) => fmtAxis(max * f) !== null).map((f) => (
          <g key={f}>
            <line x1={M.l} x2={W - M.r} y1={y(max * f)} y2={y(max * f)} className="stroke-zinc-200 dark:stroke-zinc-700" strokeWidth={0.6} />
            <text x={M.l - 4} y={y(max * f) + 3} textAnchor="end" fontSize={8} className="fill-zinc-500 dark:fill-zinc-400">{fmtAxis(max * f)}</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const x = M.l + slot * i + (slot - bw) / 2;
          const h = Math.max(b.value > 0 ? 1.5 : 0, (b.value / max) * ph);
          const color =
            b.kind === "high" ? "fill-emerald-500" : b.kind === "low" ? "fill-amber-500" : "fill-blue-500 dark:fill-blue-400";
          return (
            <g
              key={i}
              tabIndex={0}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(active === i ? null : i)}
              className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-blue-600"
            >
              <title>{b.tip}</title>
              <rect x={M.l + slot * i} y={M.t} width={slot} height={ph} fill="transparent" stroke="none" />
              {b.value > 0 ? (
                <rect x={x} y={M.t + ph - h} width={bw} height={h} rx={1.5} className={color} opacity={active === null || active === i ? 1 : 0.55} />
              ) : (
                <rect x={x} y={M.t + ph - 1} width={bw} height={1} className={b.kind === "low" ? "fill-amber-500" : "fill-zinc-300 dark:fill-zinc-600"} />
              )}
              {b.kind && (
                <text x={x + bw / 2} y={M.t + ph - h - 3} textAnchor="middle" fontSize={8} className={b.kind === "high" ? "fill-emerald-600 dark:fill-emerald-400" : "fill-amber-600 dark:fill-amber-400"}>
                  {b.kind === "high" ? "▲" : "▼"}
                </text>
              )}
            </g>
          );
        })}
        {bars.map((b, i) =>
          i % step === 0 || i === bars.length - 1 ? (
            i === bars.length - 1 && i % step !== 0 && bars.length - 1 - (i - (i % step)) < step * 0.6 ? null : (
              <text key={`x${i}`} x={M.l + slot * i + slot / 2} y={H - 6} textAnchor="middle" fontSize={8} className="fill-zinc-500 dark:fill-zinc-400">{b.xLabel}</text>
            )
          ) : null,
        )}
      </svg>
      <p className="mt-1 min-h-5 text-center text-xs text-zinc-600 dark:text-zinc-300" aria-live="polite">
        {active !== null ? bars[active].tip : ""}
      </p>
    </div>
  );
}

/** Counts have no halves: no line at 0.5 or 2.5 (rounded labels read 0, 1, 1). */
const wholeOnly = (v: number) => (Number.isInteger(v) ? String(v) : null);

const compact = (tetri: number) => {
  const lari = tetri / 100;
  if (lari >= 1000) return `${pct(Math.round(lari / 100) / 10)}k`;
  return String(Math.round(lari * 10) / 10).replace(".", ",");
};

/* ---------------------------------- bits ---------------------------------- */

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${className}`}>
      <h2 className="mb-3 text-sm font-semibold text-zinc-800 dark:text-zinc-100">{title}</h2>
      {children}
    </section>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: "up" | "down" }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="text-xs text-zinc-600 dark:text-zinc-400">{label}</div>
      <div className="mt-1 break-words text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{value}</div>
      {sub !== undefined && (
        <div className={`mt-0.5 text-xs ${tone === "up" ? "text-emerald-700 dark:text-emerald-400" : tone === "down" ? "text-red-700 dark:text-red-400" : "text-zinc-600 dark:text-zinc-400"}`}>{sub}</div>
      )}
    </div>
  );
}

function ShareBar({ ratio, className = "bg-blue-500 dark:bg-blue-400" }: { ratio: number; className?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800" aria-hidden>
      <div className={`h-full rounded-full ${className}`} style={{ width: `${Math.max(ratio > 0 ? 1.5 : 0, Math.min(1, ratio) * 100)}%` }} />
    </div>
  );
}

/* ---------------------------------- tree ---------------------------------- */

function nodeLabel(n: TreeNode, { locale, t }: Fmt): string {
  switch (n.level) {
    case "year": return String(n.year);
    case "quarter": return fill(t.quarter, { n: n.quarter! });
    case "month": return MONTH_NAMES[locale][n.month0!];
    case "week": return `${fill(t.week, { n: n.isoWeek! })} · ${range(n.start!, n.end!, locale)}`;
  }
}

function TreeRows({ nodes, f, defaultOpen }: { nodes: TreeNode[]; f: Fmt; defaultOpen: boolean }) {
  const max = Math.max(1, ...nodes.map((n) => n.totalTetri));
  const { best, worst } = bestWorstChild(nodes);
  return (
    <ul className="space-y-1">
      {nodes.map((n, i) => {
        const mark =
          i === best ? <span className="text-emerald-700 dark:text-emerald-400" title={f.t.treeBest} aria-label={f.t.treeBest}>▲</span>
          : i === worst ? <span className="text-amber-700 dark:text-amber-400" title={f.t.treeWorst} aria-label={f.t.treeWorst}>▼</span>
          : null;
        const row = (
          <>
            <span className="flex flex-1 items-center gap-1.5 text-sm text-zinc-800 sm:min-w-0 dark:text-zinc-100">
              {n.children.length > 0 ? <span className="inline-block w-3 text-zinc-500 transition-transform group-open:rotate-90" aria-hidden>▸</span> : <span className="inline-block w-3" />}
              <span className="sm:truncate">{nodeLabel(n, f)}</span>
              {mark}
            </span>
            <span className="text-sm font-medium tabular-nums text-zinc-900 dark:text-zinc-50">{money(n.totalTetri)}</span>
            <span className="hidden w-16 text-right text-xs tabular-nums text-zinc-600 sm:inline dark:text-zinc-400">{fill(f.t.invoicesCount, { n: n.count })}</span>
            <div className="w-full pl-[18px]"><ShareBar ratio={n.totalTetri / max} className={i === best ? "bg-emerald-500" : i === worst ? "bg-amber-500" : "bg-blue-500 dark:bg-blue-400"} /></div>
          </>
        );
        return (
          <li key={n.key}>
            {n.children.length > 0 ? (
              <details className="group" open={defaultOpen && i === 0}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-1 py-1 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 [&::-webkit-details-marker]:hidden">{row}</summary>
                <div className="ml-3 border-l border-zinc-200 pl-2 pt-1 dark:border-zinc-700">
                  <TreeRows nodes={n.children} f={f} defaultOpen={defaultOpen && i === 0} />
                </div>
              </details>
            ) : (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 py-1">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* -------------------------------- dashboard -------------------------------- */

const PAGE = 15;

export function Dashboard({ data, locale = "ka", t: tIn }: { data: Data; locale?: CalLocale; t?: Partial<DashboardLabels> }) {
  const t = useMemo<DashboardLabels>(() => ({ ...DASHBOARD_LABELS_KA, ...tIn }), [tIn]);
  const f: Fmt = { locale, t };
  const today = useMemo(() => todayIso(), []);
  const [shown, setShown] = useState(PAGE);

  const m = useMemo(() => {
    const d = { ...data, invoices: data.invoices.filter(isSale) }; // no drafts, no cancelled invoices
    const inv = d.invoices;
    const first = firstInvoiceDate(inv);
    const weeks = weeklySeries(inv, today, 26);
    const months = monthlySeries(inv, today, 12);
    return {
      k: kpis(d, today),
      weeks,
      weekEx: extremes(weeks, first, today),
      months,
      monthEx: extremes(months, first, today),
      tree: revenueTree(inv),
      newCust: newCustomersByMonth(d, today, 12),
      newProd: newProductsByMonth(d, today, 12),
      topC: topCustomers(inv, 5),
      topP: topProducts(inv, 5),
      events: activity(d, 500),
      // From all invoices: these are about what is still open, not about earned money
      waiting: waitingTetri(data.invoices),
      unpaidCount: data.invoices.filter((i) => statusOf(i) === "unpaid").length,
      drafts: data.invoices.filter(isDraft).length,
    };
  }, [data, today]);

  if (data.invoices.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-xl font-bold text-transparent">{t.title}</h1>
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <h2 className="text-base font-semibold text-zinc-800 dark:text-zinc-100">{t.emptyTitle}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">{t.emptyHint}</p>
          <button className={btn} onClick={() => go("new")}>{t.emptyCta}</button>
        </div>
      </div>
    );
  }

  const { k } = m;
  const change = k.changePct;
  const weekBars: Bar[] = m.weeks.map((w) => ({
    value: w.totalTetri,
    xLabel: shortDate(w.start, locale),
    tip: `${range(w.start, w.end, locale)}: ${money(w.totalTetri)} · ${fill(t.invoicesCount, { n: w.count })}`,
    kind: m.weekEx?.lowest ? (w === m.weekEx.highest ? "high" : w === m.weekEx.lowest ? "low" : undefined) : undefined,
  }));
  const monthBars: Bar[] = m.months.map((p) => ({
    value: p.totalTetri,
    xLabel: shortMonth(locale, p.month0),
    tip: `${MONTH_NAMES[locale][p.month0]} ${p.year}: ${money(p.totalTetri)} · ${fill(t.invoicesCount, { n: p.count })}`,
    kind: m.monthEx?.lowest ? (p === m.monthEx.highest ? "high" : p === m.monthEx.lowest ? "low" : undefined) : undefined,
  }));
  const countBars = (s: MonthCount[]): Bar[] =>
    s.map((c) => ({ value: c.count, xLabel: shortMonth(locale, c.month0), tip: `${MONTH_NAMES[locale][c.month0]} ${c.year}: ${fill(t.newCountTip, { n: c.count })}` }));

  const summary = <P extends { totalTetri: number }>(ex: { highest: P; lowest: P | null } | null, best: string, worst: string, name: (p: P) => string) =>
    ex
      ? [`${best}: ${name(ex.highest)} (${money(ex.highest.totalTetri)})`, ex.lowest && `${worst}: ${name(ex.lowest)} (${money(ex.lowest.totalTetri)})`].filter(Boolean).join(" · ")
      : t.noData;
  const weekSummary = summary(m.weekEx, t.bestWeek, t.worstWeek, (w) => range(w.start, w.end, locale));
  const monthSummary = summary(m.monthEx, t.bestMonth, t.worstMonth, (p) => `${MONTH_NAMES[locale][p.month0]} ${p.year}`);
  const countAria = (title: string, s: MonthCount[]) => `${title}: ${s.map((c) => `${shortMonth(locale, c.month0)} ${c.count}`).join(", ")}`;

  const topList = (items: { name: string; totalTetri: number; count: number; share: number }[]) => (
    <ol className="space-y-3">
      {items.map((it, i) => (
        <li key={`${it.name}-${i}`}>
          <div className="flex items-baseline gap-2 text-sm">
            <span className="w-4 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-zinc-800 dark:text-zinc-100">{it.name}</span>
            <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-50">{money(it.totalTetri)}</span>
          </div>
          <div className="mt-1 flex items-center gap-2 pl-6">
            <div className="flex-1"><ShareBar ratio={it.share} className="bg-gradient-to-r from-blue-600 to-violet-500" /></div>
            <span className="w-10 text-right text-xs tabular-nums text-zinc-600 dark:text-zinc-400" title={t.share}>{pct(Math.round(it.share * 1000) / 10)}%</span>
          </div>
        </li>
      ))}
    </ol>
  );

  const icon = { invoice: ["₾", "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"], customer: ["☺", "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"], product: ["▣", "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"] } as const;

  return (
    <div className="space-y-4">
      <h1 className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-xl font-bold text-transparent">{t.title}</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label={t.kpiTotal} value={money(k.totalTetri)} />
        <Kpi
          label={t.kpiThisMonth}
          value={money(k.thisMonthTetri)}
          tone={change === null ? undefined : change >= 0 ? "up" : "down"}
          sub={change === null ? t.kpiNoLastMonth : `${change >= 0 ? "▲" : "▼"} ${pct(Math.abs(change))}% ${t.kpiVsLastMonth}`}
        />
        <Kpi label={t.kpiInvoices} value={String(k.invoiceCount)} />
        <Kpi label={t.kpiAverage} value={money(k.averageTetri)} />
        <Kpi label={t.kpiCustomers} value={String(k.customerCount)} sub={k.newCustomersThisMonth > 0 ? fill(t.kpiNewThisMonth, { n: k.newCustomersThisMonth }) : undefined} tone="up" />
        <Kpi label={t.kpiProducts} value={String(k.productCount)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Kpi label={t.kpiWaiting} value={money(m.waiting)} sub={fill(t.invoicesCount, { n: m.unpaidCount })} />
        <Kpi label={t.kpiDrafts} value={String(m.drafts)} sub={t.kpiDraftsSub} />
      </div>

      <Card title={t.weeklyTitle}>
        <BarChart bars={weekBars} fmtAxis={compact} unitDivisor={100} aria={`${fill(t.weeklyChartAria, { n: 26 })}. ${weekSummary}`} />
        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{weekSummary}</p>
      </Card>

      <Card title={t.monthlyTitle}>
        <BarChart bars={monthBars} fmtAxis={compact} unitDivisor={100} aria={`${fill(t.monthlyChartAria, { n: 12 })}. ${monthSummary}`} />
        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{monthSummary}</p>
      </Card>

      <Card title={t.treeTitle}>
        <TreeRows nodes={m.tree} f={f} defaultOpen />
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title={t.newCustomersTitle}>
          <BarChart bars={countBars(m.newCust)} fmtAxis={wholeOnly} aria={countAria(t.newCustomersTitle, m.newCust)} />
        </Card>
        <Card title={t.newProductsTitle}>
          <BarChart bars={countBars(m.newProd)} fmtAxis={wholeOnly} aria={countAria(t.newProductsTitle, m.newProd)} />
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title={t.topCustomersTitle}>{topList(m.topC)}</Card>
        <Card title={t.topProductsTitle}>{m.topP.length > 0 ? topList(m.topP) : <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.noData}</p>}</Card>
      </div>

      <Card title={t.activityTitle}>
        <ol className="relative ml-3 space-y-4 border-l border-zinc-200 pl-6 dark:border-zinc-700">
          {m.events.slice(0, shown).map((e, i) => {
            const [glyph, tone] = icon[e.type];
            const title = e.type === "invoice" ? fill(t.invoiceIssued, { number: e.number }) : e.type === "customer" ? t.newCustomerEvent : t.newProductEvent;
            return (
              <li key={i} className="relative">
                <span className={`absolute -left-[38px] flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${tone}`} aria-hidden>{glyph}</span>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="min-w-0 text-zinc-800 dark:text-zinc-100">
                    {title}
                    <span className="text-zinc-600 dark:text-zinc-400"> · {e.type === "invoice" ? e.buyer : e.name}</span>
                  </span>
                  {e.type === "invoice" && <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-50">{money(e.totalTetri)}</span>}
                </div>
                <time dateTime={e.date} className="text-xs text-zinc-600 dark:text-zinc-400">{formatDisplayDate(e.date, locale)}</time>
              </li>
            );
          })}
        </ol>
        {m.events.length > shown && (
          <button type="button" onClick={() => setShown((s) => s + PAGE)} className="mt-4 rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800">
            {t.showMore}
          </button>
        )}
      </Card>
    </div>
  );
}
