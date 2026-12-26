import { useId } from "react";
import { amountToGeorgianWords } from "@/lib/amountToGeorgianWords";
import { formatQty } from "@/lib/formatQty";
import { formatPct, formatTetri, lineTotalTetri, priceToTetri, tetriToAmountString, VAT_PCT } from "@/lib/invoice";
import { beforeVatTetri } from "@/lib/invoiceStatus";
import { documentCode, layoutInvoice } from "@/lib/invoiceLayout";
import { LogoMark } from "./brand/Logo";
import type { Invoice, Line, Party } from "./store";

export type InvoiceStyle = "color" | "plain";

/**
 * Prints the invoice in the given style. The style is a data attribute on <html>;
 * the sheet's colors are CSS variables keyed off it (globals.css), so the switch is
 * synchronous and applied before the print dialog captures the page. Restored afterwards.
 */
export function printInvoice(style: InvoiceStyle, fileName: string) {
  const root = document.documentElement;
  const prevStyle = root.getAttribute("data-invoice-style");
  const prevTitle = document.title;
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    window.removeEventListener("afterprint", restore);
    if (prevStyle === null) root.removeAttribute("data-invoice-style");
    else root.setAttribute("data-invoice-style", prevStyle);
    document.title = prevTitle;
  };
  root.setAttribute("data-invoice-style", style);
  document.title = fileName;
  window.addEventListener("afterprint", restore);
  try {
    window.print();
  } finally {
    // Chrome blocks in print() and fires afterprint; others return early, so keep a fallback.
    setTimeout(restore, 1500);
  }
}

const isoToDots = (iso: string) => iso.split("-").reverse().join(".");

const ROW_H = "8mm";
const COLS = "9mm minmax(0,1fr) 15mm 23mm 26mm 28mm"; // qty column fits "999 999,999"

function PartyBlock({ title, p }: { title: string; p: Party }) {
  return (
    <div className="min-w-0 flex-1 rounded-lg border px-3 py-2.5" style={{ borderColor: "var(--inv-line)" }}>
      <div className="mb-1 text-[9px] font-semibold uppercase tracking-wider" style={{ color: "var(--inv-accent)" }}>
        {title}
      </div>
      <div className="break-words text-[12px] font-semibold leading-tight">{p.name}</div>
      <div className="mt-1 space-y-px text-[10px] leading-snug text-slate-700">
        <div>
          {p.kind === "company" ? "საიდენტიფიკაციო კოდი" : "პირადი ნომერი"}: {p.code}
          {p.vatPayer && " · დღგ-ს გადამხდელი"}
        </div>
        {p.address && <div className="break-words">{p.address}</div>}
        {p.phone && <div>ტელ: {p.phone}</div>}
        {p.email && <div className="break-all">{p.email}</div>}
        {p.iban && <div className="break-all">ანგარიში: {p.iban}</div>}
      </div>
    </div>
  );
}

function TableHead() {
  const cell = "px-1.5";
  return (
    <div
      className="inv-thead grid items-center text-[10px] font-semibold"
      style={{ gridTemplateColumns: COLS, height: ROW_H }}
    >
      <div className={`${cell} text-center`}>#</div>
      <div className={cell}>დასახელება</div>
      <div className={cell}>ერთ.</div>
      <div className={`${cell} text-right`}>რაოდ.</div>
      <div className={`${cell} text-right`}>ფასი</div>
      <div className={`${cell} text-right`}>ჯამი</div>
    </div>
  );
}

function Rows({ lines, from, rows }: { lines: Line[]; from: number; rows: number }) {
  return (
    <div className="inv-table overflow-hidden rounded-lg border" style={{ borderColor: "var(--inv-line)" }}>
      <TableHead />
      {Array.from({ length: rows }, (_, k) => {
        const l = lines[from + k] as Line | undefined;
        return (
          <div
            key={k}
            className="inv-row grid items-center border-t text-[10.5px] tabular-nums"
            style={{ gridTemplateColumns: COLS, height: ROW_H, borderColor: "var(--inv-line)" }}
          >
            <div className="px-1.5 text-center text-slate-500">{l ? from + k + 1 : ""}</div>
            <div className="line-clamp-2 break-words px-1.5 leading-[12px]">{l?.name}</div>
            <div className="truncate px-1.5">{l?.unit}</div>
            {/* Same number style as the totals: "1,5", "1 234" */}
            <div className="truncate px-1.5 text-right">{l ? formatQty(l.qty) : ""}</div>
            <div className="truncate px-1.5 text-right">{l ? formatTetri(priceToTetri(l.price) ?? 0) : ""}</div>
            <div className="truncate px-1.5 text-right font-medium">
              {l ? formatTetri(lineTotalTetri(l.qty, l.price) ?? 0) : ""}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** With the seller's logo it takes the place of the Invoice Desk mark; the footer keeps "made with Invoice Desk". */
function BrandBar({ size = 22, logo }: { size?: number; logo?: string }) {
  if (logo)
    // eslint-disable-next-line @next/next/no-img-element -- a small data URL, nothing to optimise
    return <img src={logo} alt="" className="inv-logo w-auto max-w-[50mm] object-contain" style={{ maxHeight: size > 20 ? "16mm" : "8mm" }} />;
  return (
    <span className="inline-flex items-center gap-1.5">
      <LogoMark size={size} />
      <span className="font-semibold tracking-tight" style={{ fontSize: size * 0.62 }}>
        Invoice Desk
      </span>
    </span>
  );
}

function Sheet({ children, page, pages, style, draft }: { children: React.ReactNode; page: number; pages: number; style: InvoiceStyle; draft?: boolean }) {
  return (
    <section
      className={`invoice-sheet invoice-${style} relative flex flex-col bg-white text-slate-900`}
      data-style={style}
      style={{ width: "210mm", height: "297mm", padding: "12mm", boxSizing: "border-box", overflow: "hidden" }}
    >
      {children}
      {/* A draft printed just to check (ADR-24): it can't pass for a real invoice */}
      {draft && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="-rotate-[30deg] text-[110px] font-bold uppercase tracking-widest text-slate-400 opacity-25">მონახაზი</span>
        </div>
      )}
      <footer
        className="mt-3 flex items-center justify-between border-t pt-1.5 text-[8px] text-slate-500"
        style={{ borderColor: "var(--inv-line)" }}
      >
        <span className="inline-flex items-center gap-1">
          <LogoMark size={10} />
          შექმნილია Invoice Desk-ით
        </span>
        {pages > 1 && (
          <span>
            გვერდი {page} / {pages}
          </span>
        )}
      </footer>
    </section>
  );
}

/** Deterministic pseudo-random sequence from a string (mulberry32 over an FNV seed). */
function seeded(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Handwritten-looking scribble path (viewBox 0 0 120 40); differs per name. */
export function signaturePath(name: string): string {
  const rnd = seeded(name || "-");
  const n = 7 + Math.floor(rnd() * 3);
  const pts: [number, number][] = [[4, 26 + rnd() * 6]];
  for (let i = 1; i <= n; i++) {
    const x = 4 + ((i / n) * 100);
    const up = i % 2 === 1;
    pts.push([x, up ? 5 + rnd() * 10 : 22 + rnd() * 12]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    d += ` C${(px + (x - px) * 0.4).toFixed(1)} ${(py - 6 + rnd() * 12).toFixed(1)} ${(px + (x - px) * 0.7).toFixed(1)} ${(y + 4 - rnd() * 8).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` Q${(last[0] + 8).toFixed(1)} ${(30 + rnd() * 6).toFixed(1)} ${(last[0] + 14).toFixed(1)} ${(34 + rnd() * 3).toFixed(1)}`;
  d += ` M6 ${(35 + rnd() * 3).toFixed(1)} Q50 ${(31 + rnd() * 4).toFixed(1)} ${(96 + rnd() * 10).toFixed(1)} ${(33 + rnd() * 3).toFixed(1)}`;
  return d;
}

function Stamp({ name, code }: { name: string; code: string }) {
  const fid = `rough${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const label = name.length > 30 ? `${name.slice(0, 29)}…` : name;
  // SVG silently drops letters that don't fit on the arc (126 long), so longer names get smaller ones.
  // shortcut: 0.75 em per letter fits real names (they average up to 0.64); measure the text if one made of only wide letters (W, Ш) gets cut
  const fontSize = Math.min(9.5, (126 - 0.4 * label.length) / (0.75 * label.length));
  return (
    <svg
      viewBox="0 0 100 100"
      className="inv-stamp pointer-events-none absolute"
      style={{ width: "34mm", height: "34mm", left: "44mm", top: "-12mm", transform: "rotate(-8deg)", ["--inv-filter" as string]: `url(#${fid})` }}
      aria-hidden="true"
    >
      <defs>
        <filter id={fid} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" />
        </filter>
        <path id={`${fid}arc`} d="M19 61.3 A33 33 0 1 1 81 61.3" />
      </defs>
      <g fill="none" stroke="#1d4ed8" opacity="0.8" className="inv-stamp-ink">
        <circle cx="50" cy="50" r="47" strokeWidth="2.6" />
        <circle cx="50" cy="50" r="42" strokeWidth="0.9" />
        <circle cx="50" cy="50" r="24" strokeWidth="0.8" />
        <text fill="#1d4ed8" stroke="none" fontSize={fontSize} fontWeight="700" letterSpacing="0.4" textAnchor="middle">
          <textPath href={`#${fid}arc`} startOffset="50%">
            {label}
          </textPath>
        </text>
        <text x="50" y="47" fill="#1d4ed8" stroke="none" fontSize="8.5" fontWeight="700" textAnchor="middle">
          {code}
        </text>
        <path
          d="M50 53.5l2.1 4.4 4.8.6-3.5 3.3.9 4.8-4.3-2.4-4.3 2.4.9-4.8-3.5-3.3 4.8-.6z"
          fill="#1d4ed8"
          stroke="none"
        />
        <path d="M22 74a33 33 0 0 0 56 0" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

function Signatures({ inv, code }: { inv: Invoice; code: string }) {
  const [y, m, d] = inv.date.split("-");
  return (
    <div className="mt-auto grid grid-cols-2 gap-10 pt-6 text-[10px]">
      <div className="relative">
        <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-wider" style={{ color: "var(--inv-accent)" }}>
          გამყიდველი
        </div>
        <div className="relative h-[20mm]">
          <Stamp name={inv.seller.name} code={inv.seller.code} />
          <svg
            viewBox="0 0 120 40"
            className="absolute bottom-0 left-2"
            style={{ width: "42mm", height: "14mm" }}
            aria-hidden="true"
          >
            <path d={signaturePath(inv.seller.name)} fill="none" stroke="#0f2a6b" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="border-t border-slate-700" />
        <div className="mt-1 break-words font-medium">{inv.seller.name}</div>
        <div className="mt-1 text-[8px] leading-snug text-slate-500">
          შექმნილია ელექტრონულად · {d}.{m}.{y} · კოდი: {code}
        </div>
      </div>
      <div>
        <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-wider" style={{ color: "var(--inv-accent)" }}>
          მყიდველი
        </div>
        <div className="h-[20mm]" />
        <div className="border-t border-slate-700" />
        <div className="mt-1 break-words font-medium">{inv.buyer.name}</div>
        <div className="mt-1 text-[8px] text-slate-500">ხელმოწერა</div>
      </div>
    </div>
  );
}

/** The note as printed; the form measures it with the same classes. Keep NOTE_LINES and line-clamp-3 the same. */
export const NOTE_LINES = 3;
export const NOTE_TEXT = "whitespace-pre-wrap break-words text-[10px] leading-snug";

function Totals({ inv }: { inv: Invoice }) {
  const net = beforeVatTetri(inv);
  const sub = inv.subtotalTetri ?? net;
  const vatOnTop = inv.vatIncluded === false && inv.vatTetri !== undefined;
  const cancelled = !!inv.cancelledOn;
  const danger = { color: "var(--inv-danger)" };
  return (
    <div className="mt-4 flex flex-col items-end">
      <div className="w-[86mm] text-[11px] tabular-nums">
        {sub > net || vatOnTop ? (
          <div className="flex justify-between py-0.5">
            <span className="text-slate-600">ჯამი</span>
            <span>{formatTetri(sub)} ₾</span>
          </div>
        ) : null}
        {sub > net && !(cancelled && !inv.discountPct) ? (
          <div className="flex justify-between py-0.5">
            <span className="text-slate-600">ფასდაკლება {formatPct(inv.discountPct ?? 0)}%</span>
            <span>−{formatTetri(sub - net)} ₾</span>
          </div>
        ) : null}
        {vatOnTop ? (
          <div className="flex justify-between py-0.5">
            <span className="text-slate-600">დღგ {VAT_PCT}%</span>
            <span>+{formatTetri(inv.vatTetri!)} ₾</span>
          </div>
        ) : null}
        {/* Cancelled (ADR-23): the old amount stays readable but struck through; what is owed now is 0 */}
        {cancelled && (
          <div className="mt-1 flex items-baseline justify-between py-0.5">
            <span className="text-slate-600">ინვოისის თანხა</span>
            <span className="text-slate-600 line-through">{formatTetri(inv.totalTetri)} ₾</span>
          </div>
        )}
        <div
          className={`${cancelled ? "" : "mt-1 "}flex items-baseline justify-between border-t-2 pt-1.5 font-bold`}
          style={{ borderColor: cancelled ? "var(--inv-danger)" : "var(--inv-total)", color: cancelled ? "var(--inv-danger)" : "var(--inv-total)" }}
        >
          <span className="text-[11px]">{cancelled ? "გაუქმებულია · გადასახდელი" : "სულ გადასახდელი"}</span>
          <span className="text-[17px]">{formatTetri(cancelled ? 0 : inv.totalTetri)} ₾</span>
        </div>
        {inv.vatIncluded && inv.vatTetri !== undefined && (
          <div className={`flex justify-between py-0.5 text-[10px] text-slate-600 ${cancelled ? "line-through" : ""}`}>
            <span>მ.შ. დღგ {VAT_PCT}%</span>
            <span>{formatTetri(inv.vatTetri)} ₾</span>
          </div>
        )}
      </div>
      <div className="mt-1.5 w-full text-right text-[10px] text-slate-700">
        სიტყვებით: {amountToGeorgianWords(tetriToAmountString(cancelled ? 0 : inv.totalTetri))}
      </div>
      {cancelled && (
        <p className="mt-2 w-full rounded border px-2 py-1 text-[10px] leading-snug" style={{ ...danger, borderColor: "var(--inv-danger)" }}>
          ინვოისი გაუქმებულია {isoToDots(inv.cancelledOn!)}. მიზეზი: {inv.cancelReason}
        </p>
      )}
      {inv.note && (
        <p className={`mt-3 line-clamp-3 w-full text-slate-600 ${NOTE_TEXT}`}>
          {inv.note}
        </p>
      )}
    </div>
  );
}

/** The invoice: fixed A4 sheets (210x297 mm), the only thing that prints. Georgian only. */
/** `decorative`: used as a picture on the landing page, so the title is not a heading. */
export function InvoiceView({ inv, style = "color", decorative = false, logo }: { inv: Invoice; style?: InvoiceStyle; decorative?: boolean; logo?: string }) {
  const Title = decorative ? "div" : "h1";
  const [y, m, d] = inv.date.split("-");
  const date = `${d}.${m}.${y}`;
  const { pages } = layoutInvoice(inv.lines.length, { allowOverflow: true }); // never crash on old data
  const total = pages.length;
  const code = documentCode(inv);

  return (
    <div className="invoice-scroll" lang="ka">
      <div className="invoice-root mx-auto flex w-max flex-col gap-6">
        {pages.map((pg, i) => {
          const first = i === 0;
          const last = i === total - 1;
          return (
            <Sheet key={i} page={i + 1} pages={total} style={style} draft={inv.status === "draft"}>
              {first ? (
                <>
                  <header className="mb-5 flex items-start justify-between">
                    <div>
                      <BrandBar logo={logo} />
                      <Title className="mt-3 text-[28px] font-bold leading-none tracking-tight">ინვოისი</Title>
                      {inv.corrects && <div className="mt-1 text-[11px]">ცვლის გაუქმებულ ინვოისს № {inv.corrects}</div>}
                      {inv.cancelledOn && (
                        <div className="mt-1.5 inline-block rounded border-2 px-2 py-0.5 text-[11px] font-bold uppercase" style={{ color: "var(--inv-danger)", borderColor: "var(--inv-danger)" }}>
                          გაუქმებულია · {isoToDots(inv.cancelledOn)}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-[11px] leading-snug">
                      <div>
                        № <span className="font-semibold">{inv.number}</span>
                      </div>
                      <div className="text-slate-600">თარიღი: {date}</div>
                    </div>
                  </header>
                  <div className="mb-5 flex gap-4">
                    <PartyBlock title="გამყიდველი" p={inv.seller} />
                    <PartyBlock title="მყიდველი" p={inv.buyer} />
                  </div>
                </>
              ) : (
                <header className="mb-4 flex items-center justify-between border-b pb-2" style={{ borderColor: "var(--inv-line)" }}>
                  <BrandBar size={18} logo={logo} />
                  <div className="text-[11px]">
                    <span className="font-bold">ინვოისი</span> № {inv.number}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    გვერდი {i + 1} / {total}
                  </div>
                </header>
              )}
              <Rows lines={inv.lines} from={pg.from} rows={pg.rows} />
              {!last && <div className="mt-auto pb-2 text-right text-[9px] text-slate-500">გაგრძელება მომდევნო გვერდზე →</div>}
              {last && (
                <>
                  <Totals inv={inv} />
                  <Signatures inv={inv} code={code} />
                </>
              )}
            </Sheet>
          );
        })}
      </div>
    </div>
  );
}
