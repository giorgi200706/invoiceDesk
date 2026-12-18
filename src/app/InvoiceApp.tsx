"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sanitizeAmountInput } from "@/lib/amountToGeorgianWords";
import { DISCOUNTS, discountFromTotal, discountTetri, formatPct, formatTetri, invoiceNumber, lineTotalTetri, parseDiscountPct, priceToTetri, tetriToAmountString, VAT_PCT, vatTetri } from "@/lib/invoice";
import { gmailUrl, invoiceEmail, mailtoUrl } from "@/lib/sendInvoice";
import { type ValidationError, validateCode, validateEmail, validateIban, validateName, validatePhone } from "@/lib/validate";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextArea, TextInput } from "./GeorgianMode";
import { InvoiceView, printInvoice, type InvoiceStyle } from "./InvoiceView";
import { MAX_INVOICE_LINES } from "@/lib/invoiceLayout";
import { amountNow, beforeVatTetri, cancel, counterOf, deleteDraft, editDraft, isDraft, issue, setPaid, statusOf, type Status } from "@/lib/invoiceStatus";
import { formatDisplayDate } from "@/lib/calendar";
import { buildIndex, searchIndex } from "@/lib/search";
import { BackupBanner, BackupCard, Welcome, downloadCsv } from "./Backup";
import { invoicesTable } from "@/lib/backup";
import { Combobox } from "./Combobox";
import { Dashboard } from "./Dashboard";
import { DatePicker } from "./DatePicker";
import { go, openInvoice, useRoute } from "./shell/nav";
import { NumberInput } from "./NumberInput";
import {
  type Data,
  type Invoice,
  type Line,
  type Party,
  type Product,
  emptyParty,
  syncDemoFromUrl,
  newId,
  todayIso,
  update,
  useData,
} from "./store";

const input =
  "w-full rounded border border-gray-300 bg-transparent px-2 py-1.5 text-sm dark:border-gray-600";
const btn = "rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40";
const btn2 = "rounded border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800";

// Page titles (t.app.titles); navigation itself is the toolbar (shell/Toolbar.tsx), route state is the URL hash.

/**
 * Back, Print and PDF. Both Print and PDF open the browser's print dialog, so a click
 * first asks for the style: in color, or black and white (saves ink when printing).
 */
function PrintActions({ inv, customers }: { inv: Invoice; customers: Party[] }) {
  const { t } = useT();
  const [picking, setPicking] = useState<"print" | "pdf" | null>(null);
  // "Send to client" (ADR-29): offered right after Save as PDF, or by its own button.
  const [sending, setSending] = useState(false);
  // A draft first asks: issue it now, or print it as a draft (watermark) just to check (ADR-24).
  const [issueIt, setIssueIt] = useState<boolean | null>(null);
  const draft = isDraft(inv);
  const toggle = (k: "print" | "pdf") => {
    setPicking(picking === k ? null : k);
    setIssueIt(null);
  };
  const run = (style: InvoiceStyle) => {
    const offerSend = picking === "pdf" && (!draft || !!issueIt);
    setPicking(null);
    setIssueIt(null);
    setSending(offerSend);
    // flushSync: the sheet must lose its DRAFT mark before the print dialog takes the picture
    if (draft && issueIt) flushSync(() => update((d) => issue(d, inv.number)));
    printInvoice(style, fmt(t.app.fileName, { n: inv.number }));
  };
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <button className={btn2} onClick={() => go("list")}>{t.app.back}</button>
      <button className={btn2} aria-expanded={picking === "print"} onClick={() => toggle("print")}>{t.app.print}</button>
      <button className={btn} title={t.app.pdfHint} aria-expanded={picking === "pdf"} onClick={() => toggle("pdf")}>{t.app.savePdf}</button>
      {!draft && !inv.cancelledOn && (
        <button className={btn2} aria-expanded={sending} onClick={() => { setSending(!sending); setPicking(null); }}>{t.app.send.button}</button>
      )}
      {sending && !picking && !isDraft(inv) && !inv.cancelledOn ? (
        <SendToClient inv={inv} customers={customers} onClose={() => setSending(false)} />
      ) : picking && draft && issueIt === null ? (
        <div role="group" aria-label={t.app.status.chooseIssue} className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{t.app.status.chooseIssue}</span>
          <button className={btn2} autoFocus onClick={() => setIssueIt(true)}>{t.app.status.issuePrint}</button>
          <button className={btn2} onClick={() => setIssueIt(false)}>{t.app.status.printDraft}</button>
        </div>
      ) : picking ? (
        <div role="group" aria-label={t.app.chooseStyle} className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{t.app.chooseStyle}</span>
          <button className={btn2} autoFocus onClick={() => run("color")}>{t.app.styleColor}</button>
          <button className={btn2} onClick={() => run("plain")}>{t.app.stylePlain}</button>
        </div>
      ) : (
        <span className="text-xs opacity-60">{t.app.printPlainHint}</span>
      )}
    </div>
  );
}

/**
 * Gmail (or the default mail app) opens with the client's address, subject and text filled in;
 * the user attaches the PDF they saved. A missing address is typed here and kept on the customer.
 */
function SendToClient({ inv, customers, onClose }: { inv: Invoice; customers: Party[]; onClose: () => void }) {
  const { t } = useT();
  const saved = customers.find((c) => c.code === inv.buyer.code)?.email || inv.buyer.email;
  const [to, setTo] = useState(saved);
  const bad = !to.trim() || !!validateEmail(to);
  const mail = invoiceEmail(inv, to);
  // Typed address goes to the customer, so it's there next time (the issued invoice itself never changes).
  const keep = () => {
    if (to.trim() !== saved) update((d) => ({ ...d, customers: d.customers.map((c) => (c.code === inv.buyer.code ? { ...c, email: to.trim() } : c)) }));
  };
  const link = "rounded px-3 py-1.5 text-sm font-medium";
  return (
    <div role="group" aria-label={t.app.send.button} className="flex basis-full flex-wrap items-end gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 dark:border-blue-800 dark:bg-blue-950/40">
      <p className="basis-full text-sm">{fmt(t.app.send.hint, { file: fmt(t.app.fileName, { n: inv.number }) })}</p>
      <div className="min-w-0 flex-1 basis-56">
        <Field label={t.app.send.to} error={to.trim() && bad ? t.err.email : ""}>
          <input className={input} type="email" value={to} autoFocus={!saved} aria-invalid={!!to.trim() && bad} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <a className={`${link} bg-blue-600 text-white hover:bg-blue-700 ${bad ? "pointer-events-none opacity-40" : ""}`} aria-disabled={bad} href={bad ? undefined : gmailUrl(mail)} target="_blank" rel="noopener noreferrer" onClick={keep}>{t.app.send.gmail}</a>
      <a className={`${link} border border-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 ${bad ? "pointer-events-none opacity-40" : ""}`} aria-disabled={bad} href={bad ? undefined : mailtoUrl(mail)} onClick={keep}>{t.app.send.other}</a>
      <button className="text-sm opacity-70 hover:opacity-100 hover:underline" onClick={onClose}>{t.app.cancel}</button>
    </div>
  );
}

/** On-screen state of a saved invoice and what can be done with it (ADR-23). Never printed. */
// Printed on the (Georgian) invoice when "Correct" cancels it.
const CORRECTED_REASON = "შესწორებულია, ცვლის ახალი ინვოისი";

function StatusBar({ inv, replacedBy, onEdit }: { inv: Invoice; replacedBy?: string; onEdit: () => void }) {
  const { t, lang } = useT();
  const [payDate, setPayDate] = useState(todayIso);
  const [cancelling, setCancelling] = useState(false);
  // Issue and Mark as paid are confirmed on the page, not with confirm(): some browsers auto-accept dialogs.
  const [step, setStep] = useState<"issue" | "pay" | null>(null);
  const stepBox = "flex basis-full flex-wrap items-center gap-2 border-t border-gray-200 pt-2 dark:border-gray-800";
  const [reason, setReason] = useState("");
  const s = t.app.status;
  const box = "flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm print:hidden";
  const link = (n: string) => <button className="font-medium text-blue-600 hover:underline" onClick={() => openInvoice(n)}>{n}</button>;
  if (isDraft(inv)) {
    return (
      <div className={`${box} border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40`}>
        <span className="min-w-0 flex-1 basis-64">{s.draftNote}{inv.corrects && <> · {s.replaces} {link(inv.corrects)}</>}</span>
        <button className={btn2} onClick={onEdit}>{t.app.edit}</button>
        <button className={btn2} aria-expanded={step === "issue"} onClick={() => setStep("issue")}>{s.issue}</button>
        <button className="text-sm text-red-600 hover:underline" onClick={() => {
          if (!confirm(fmt(t.app.list.confirmDelete, { n: inv.number }))) return;
          update((d) => deleteDraft(d, inv.number));
          go("list");
        }}>{t.app.delete}</button>
        {step === "issue" && (
          <div className={stepBox}>
            <span className="min-w-0 flex-1 basis-56">{fmt(s.issueConfirm, { n: inv.number })}</span>
            <button className={btn} autoFocus onClick={() => { update((d) => issue(d, inv.number)); setStep(null); }}>{s.issueConfirmButton}</button>
            <button className={btn2} onClick={() => setStep(null)}>{t.app.back}</button>
          </div>
        )}
      </div>
    );
  }
  if (inv.cancelledOn) {
    return (
      <div className={`${box} border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40`}>
        <span className="min-w-0 flex-1 basis-64">
          {fmt(s.cancelledNote, { date: formatDisplayDate(inv.cancelledOn, lang), was: formatTetri(inv.totalTetri) })}
          {inv.cancelReason && <> {s.reason}: <b>{inv.cancelReason}</b></>}
          {replacedBy && <> · {s.replacedBy} {link(replacedBy)}</>}
        </span>
      </div>
    );
  }
  // "Correct" = cancel + a new draft with the same content, to fix (ADR-24).
  const correct = () => {
    if (!confirm(fmt(s.correctConfirm, { n: inv.number }))) return;
    update((d) => cancel(d, inv.number, CORRECTED_REASON, todayIso()));
    startCorrection(inv);
  };
  const doCancel = () => {
    if (!reason.trim()) return;
    update((d) => cancel(d, inv.number, reason, todayIso()));
    setCancelling(false);
  };
  return (
    <div className={`${box} ${inv.paidOn ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-gray-200 dark:border-gray-800"}`}>
      <span className="min-w-0 flex-1 basis-64">
        {inv.paidOn ? fmt(s.paidOn, { date: formatDisplayDate(inv.paidOn, lang) }) : s.issuedNote}
        {inv.corrects && <> · {s.replaces} {link(inv.corrects)}</>}
      </span>
      {inv.paidOn ? (
        <button className={btn2} onClick={() => update((d) => setPaid(d, inv.number, null))}>{s.markUnpaid}</button>
      ) : (
        <button className={btn} aria-expanded={step === "pay"} onClick={() => setStep("pay")}>{s.markPaid}</button>
      )}
      <button className={btn2} onClick={correct}>{s.correct}</button>
      {!cancelling && <button className="text-sm text-red-600 hover:underline" onClick={() => setCancelling(true)}>{s.cancel}</button>}
      {step === "pay" && !inv.paidOn && (
        <div className={stepBox}>
          <span>{fmt(s.payAsk, { n: inv.number, sum: formatTetri(inv.totalTetri) })}</span>
          <span className="w-44"><DatePicker className={input} value={payDate} min={inv.date} onChange={setPayDate} aria-label={s.paidDate} locale={lang} labels={t.datePicker} /></span>
          <button className={btn} onClick={() => { update((d) => setPaid(d, inv.number, payDate || todayIso())); setStep(null); }}>{s.payConfirmButton}</button>
          <button className={btn2} onClick={() => setStep(null)}>{t.app.back}</button>
        </div>
      )}
      {cancelling && (
        <div className="flex basis-full flex-wrap items-end gap-2 border-t border-gray-200 pt-2 dark:border-gray-800">
          <div className="min-w-0 flex-1 basis-56">
            <Field label={fmt(s.cancelAsk, { n: inv.number, was: formatTetri(inv.totalTetri) })}>
              <TextInput className={input} autoFocus value={reason} placeholder={s.reasonPlaceholder} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doCancel()} />
            </Field>
          </div>
          <button className="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40" disabled={!reason.trim()} onClick={doCancel}>{s.cancelConfirmButton}</button>
          <button className={btn2} onClick={() => setCancelling(false)}>{t.app.back}</button>
        </div>
      )}
    </div>
  );
}

/**
 * On-screen note (never printed) listing products whose current price differs from the
 * price on this invoice. Compared as tetri, so "4,5" and "4,50" count as the same price.
 */
function PriceChanges({ inv, products }: { inv: Invoice; products: Product[] }) {
  const { t, lang } = useT();
  const seen = new Set<string>();
  const changed = inv.lines.flatMap((l) => {
    const p = products.find((x) => x.name === l.name);
    const was = priceToTetri(l.price);
    const now = p ? priceToTetri(p.price) : null;
    if (seen.has(l.name) || was === null || now === null || was === now) return [];
    seen.add(l.name);
    return [{ name: l.name, was, now }];
  });
  if (!changed.length) return null;
  return (
    <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 print:hidden">
      <p className="font-medium">{fmt(t.app.priceChanged.title, { date: formatDisplayDate(inv.date, lang) })}</p>
      <ul className="mt-1 list-disc pl-5">
        {changed.map((c) => (
          <li key={c.name}>{fmt(t.app.priceChanged.line, { name: c.name, was: formatTetri(c.was), now: formatTetri(c.now) })}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs opacity-75">{t.app.priceChanged.hint}</p>
    </div>
  );
}

/** A4 is ~794px wide: on narrower screens shrink the sheet (CSS zoom) so the page never scrolls sideways. Print stays 1:1 (globals.css). */
const A4_PX = (210 / 25.4) * 96;
function FitToWidth({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / A4_PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="invoice-fit min-w-0" style={{ "--fit": scale } as React.CSSProperties}>
      {children}
    </div>
  );
}

export function InvoiceApp() {
  useEffect(() => {
    if (syncDemoFromUrl() && !location.hash) go("dashboard");
  }, []); // runs once on entry
  const data = useData();
  const { t, lang } = useT();
  const { tab, invoice } = useRoute();
  const [editing, setEditing] = useState<string | null>(null);

  if (!data) return null;

  // Not in demo mode (?demo=1: data in memory only, nothing to lose).
  const real = new URLSearchParams(location.search).get("demo") !== "1";
  const banner = real && <BackupBanner data={data} />;
  const viewing = invoice ? data.invoices.find((i) => i.number === invoice) ?? null : null;
  if (viewing && editing === viewing.number && isDraft(viewing)) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{fmt(t.app.status.editTitle, { n: viewing.number })}</h1>
        <NewInvoice
          key={"edit-" + viewing.number}
          data={data}
          editing={viewing}
          onCancel={() => setEditing(null)}
          onSaved={(inv) => {
            setEditing(null);
            openInvoice(inv.number);
          }}
          goMe={() => go("me")}
        />
      </main>
    );
  }
  if (viewing) {
    return (
      <main className="flex flex-col gap-4 p-4 print:p-0">
        {banner}
        <PrintActions inv={viewing} customers={data.customers} />
        {lang !== "ka" && <p className="text-xs opacity-60 print:hidden">{t.app.status.sheetGeorgian}</p>}
        <StatusBar inv={viewing} replacedBy={data.invoices.find((i) => i.corrects === viewing.number)?.number} onEdit={() => setEditing(viewing.number)} />
        <PriceChanges inv={viewing} products={data.products} />
        <FitToWidth>
          <InvoiceView inv={viewing} />
        </FitToWidth>
      </main>
    );
  }

  return (
    <main className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 ${tab === "dashboard" ? "max-w-6xl" : "max-w-4xl"}`}>
      {real && <Welcome data={data} />}
      {banner}
      {/* The dashboard has its own gradient heading */}
      {tab !== "dashboard" && <h1 className="text-2xl font-semibold tracking-tight">{t.app.titles[tab]}</h1>}
      {tab === "dashboard" && <Dashboard data={data} locale={lang} t={t.dashboard} />}
      {tab === "new" && (
        <NewInvoice
          data={data}
          onSaved={(inv) => openInvoice(inv.number)}
          goMe={() => go("me")}
        />
      )}
      {tab === "list" && (
        <InvoiceList
          data={data}
          open={(inv) => openInvoice(inv.number)}
          copy={(inv) => startCopy(inv, data.products)}
        />
      )}
      {tab === "customers" && <Customers data={data} />}
      {tab === "products" && <Products data={data} />}
      {tab === "me" && <Me data={data} />}
    </main>
  );
}

/* ---------- party form (seller, customer) ---------- */

function PartyFields({ p, set, withIban, showAll }: {
  p: Party; set: (p: Party) => void; withIban?: boolean; showAll?: boolean;
}) {
  const { t } = useT();
  const errors = partyErrors(p, withIban);
  // Required-but-empty errors show only after a save attempt; format errors show as soon as something is typed.
  const err = (k: keyof Party) => {
    const key = errors[k];
    return key && (showAll || String(p[k]).trim()) ? t.err[key] : "";
  };
  const fld = (k: keyof Party, label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => {
    const e = err(k);
    // Only free text is converted; code, phone, e-mail and IBAN stay Latin/digits.
    const Input = k === "name" || k === "address" ? TextInput : "input";
    return (
      <Field label={label} error={e}>
        <Input
          className={`${input} ${e ? "border-red-500 dark:border-red-500" : ""}`}
          value={String(p[k])}
          aria-invalid={!!e}
          onChange={(ev) => set({ ...p, [k]: ev.target.value })}
          {...extra}
        />
      </Field>
    );
  };
  const company = p.kind === "company";
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="flex gap-4 text-sm sm:col-span-2">
        {(["company", "person"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1">
            <input type="radio" checked={p.kind === k} onChange={() => set({ ...p, kind: k })} />
            {k === "company" ? t.app.party.company : t.app.party.person}
          </label>
        ))}
      </div>
      {fld("name", company ? t.app.party.nameCompany : t.app.party.namePerson)}
      {fld("code", company ? t.app.party.codeCompany : t.app.party.codePerson, { inputMode: "numeric" })}
      {fld("address", t.app.party.address)}
      {fld("phone", t.app.party.phone, { inputMode: "tel" })}
      {fld("email", t.app.party.email, { type: "email" })}
      {withIban && fld("iban", t.app.party.iban)}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    // No opacity here: it would trap the number pad / calendar popovers under later content.
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {error && <span className="text-red-600">{error}</span>}
    </label>
  );
}

function partyErrors(p: Party, withIban?: boolean): Partial<Record<keyof Party, Exclude<ValidationError, "">>> {
  const e: Partial<Record<keyof Party, ValidationError>> = {
    name: validateName(p.name),
    code: validateCode(p.code, p.kind),
    phone: validatePhone(p.phone),
    email: validateEmail(p.email),
    iban: withIban ? validateIban(p.iban) : "",
  };
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as Partial<Record<keyof Party, Exclude<ValidationError, "">>>;
}

const partyOk = (p: Party, withIban?: boolean) => Object.keys(partyErrors(p, withIban)).length === 0;

/** Trims fields and stores IBAN as "GE29NB..." (uppercase, no spaces). */
const cleanParty = (p: Party): Party => ({
  ...p,
  name: p.name.trim(), code: p.code.trim(), address: p.address.trim(), phone: p.phone.trim(),
  email: p.email.trim(), iban: p.iban.replace(/\s/g, "").toUpperCase(),
});

/* ---------- my data ---------- */

function Me({ data }: { data: Data }) {
  const { t } = useT();
  const seller = data.seller;
  const [p, setP] = useState<Party>(seller ?? emptyParty());
  const [saved, setSaved] = useState(false);
  const [tried, setTried] = useState(false);
  const save = () => {
    setTried(true);
    if (!partyOk(p, true)) return;
    update((d) => ({ ...d, seller: cleanParty(p) }));
    setSaved(true);
  };
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t.app.me.heading}</h2>
      <PartyFields p={p} set={(x) => { setP(x); setSaved(false); }} withIban showAll={tried} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5" checked={!!p.vatPayer} onChange={(e) => { setP({ ...p, vatPayer: e.target.checked }); setSaved(false); }} />
        <span>{t.app.me.vatPayer}<span className="block text-xs text-slate-600 dark:text-slate-300">{t.app.me.vatPayerHint}</span></span>
      </label>
      <div className="flex items-center gap-3">
        <button className={btn} onClick={save}>{t.app.save}</button>
        {tried && !partyOk(p, true) && <span role="alert" className="text-sm text-red-600">{t.app.fixFields}</span>}
        {saved && <span className="text-sm text-green-600">{t.app.saved}</span>}
      </div>
      <BackupCard data={data} />
    </section>
  );
}

/* ---------- new invoice ---------- */

const blankLine = (): Line => ({ name: "", unit: "", qty: "1", price: "" });

/**
 * Lines come only from the product list: name, unit and price are copied from the chosen
 * product (a snapshot, so old invoices keep their prices). A copied invoice gets today's
 * unit and price; a product that no longer exists leaves an empty line to pick again.
 */
const lineFromProducts = (l: Line, products: Product[]): Line => {
  const p = products.find((x) => x.name === l.name);
  return p ? { ...l, unit: p.unit, price: p.price } : { ...blankLine(), qty: l.qty };
};

/** Add a missing product without leaving the invoice; it goes into the product list and onto the invoice. */
function QuickProduct({ products, full, onAdded }: { products: Product[]; full: boolean; onAdded: (p: Product) => void }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("ც");
  const [price, setPrice] = useState("");
  const exists = products.some((p) => p.name === name.trim());
  const ok = name.trim() !== "" && !exists && unit.trim() !== "" && priceToTetri(price) !== null;
  if (!open) {
    return (
      <button className="self-start text-sm text-blue-600 hover:underline disabled:opacity-40" disabled={full} title={t.app.invoice.newProductHint} onClick={() => setOpen(true)}>
        {t.app.invoice.newProduct}
      </button>
    );
  }
  const add = () => {
    if (!ok) return;
    const p: Product = { id: newId(), name: name.trim(), unit: unit.trim(), price };
    update((d) => ({ ...d, products: [...d.products, p] }));
    onAdded(p);
    setName("");
    setPrice("");
    setOpen(false);
  };
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_auto_auto]">
        <Field label={t.app.products.name} error={exists ? t.app.invoice.productExists : undefined}>
          <TextInput className={input} autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-invalid={exists} />
        </Field>
        <Field label={t.app.products.unit}><TextInput className={input} value={unit} onChange={(e) => setUnit(e.target.value)} /></Field>
        <Field label={t.app.products.price}><NumberInput className={input} value={price} onChange={(e) => setPrice(sanitizeAmountInput(e.target.value))} onKeyDown={(e) => e.key === "Enter" && add()} /></Field>
        <button className={btn} disabled={!ok} onClick={add}>{t.app.products.add}</button>
        <button className={btn2} onClick={() => setOpen(false)}>{t.app.cancel}</button>
      </div>
    </div>
  );
}

/** The invoice form as typed. Outside edit mode it lives in sessionStorage until saved, so leaving the page loses nothing (ADR-24). */
type FormState = {
  date: string; buyer: Party; lines: Line[]; note: string;
  discMode: "pct" | "total"; pctText: string; totalText: string;
  vatIncluded: boolean; // VAT payers only (ADR-27): prices include VAT (default) or VAT goes on top
  corrects?: string; // made by "Correct": the cancelled invoice this one replaces
};
const formKey = () => "invoice-desk:form" + (new URLSearchParams(location.search).get("demo") === "1" ? ":demo" : "");
const blankForm = (): FormState => ({
  date: todayIso(), buyer: emptyParty(), lines: [blankLine()], note: "", discMode: "pct", pctText: "", totalText: "", vatIncluded: true,
});
function loadForm(): FormState {
  try {
    const raw = sessionStorage.getItem(formKey());
    return raw ? { ...blankForm(), ...JSON.parse(raw) } : blankForm();
  } catch {
    return blankForm();
  }
}
const saveForm = (f: FormState) => sessionStorage.setItem(formKey(), JSON.stringify(f));

/** The discount as saved. An agreed total (its % is rounded) reopens as that total, so it stays to the tetri. */
function discountOf(inv: Invoice): Pick<FormState, "discMode" | "pctText" | "totalText"> {
  const sub = inv.subtotalTetri;
  const net = beforeVatTetri(inv);
  const agreed = sub !== undefined && sub > net && discountTetri(sub, inv.discountPct ?? 0) !== sub - net;
  return agreed
    ? { discMode: "total", pctText: "", totalText: tetriToAmountString(net) }
    : { discMode: "pct", pctText: inv.discountPct ? formatPct(inv.discountPct) : "", totalText: "" };
}
const sameContent = (inv: Invoice) => ({ buyer: { ...inv.buyer }, lines: inv.lines.map((l) => ({ ...l })), note: inv.note, vatIncluded: inv.vatIncluded ?? true, ...discountOf(inv) });

/** "Copy as new": today's date and today's prices. */
function startCopy(inv: Invoice, products: Product[]) {
  saveForm({
    ...blankForm(), buyer: { ...inv.buyer }, note: inv.note,
    lines: inv.lines.slice(0, MAX_INVOICE_LINES).map((l) => lineFromProducts(l, products)),
    pctText: inv.discountPct ? formatPct(inv.discountPct) : "",
    vatIncluded: inv.vatIncluded ?? true,
  });
  go("new");
}

/** "Correct": the cancelled invoice's lines, prices and total, dated today, ready to fix. */
function startCorrection(inv: Invoice) {
  saveForm({ ...blankForm(), ...sameContent(inv), corrects: inv.number });
  go("new");
}

/**
 * New invoice (kept while typing, see FormState), or (`editing`) a draft opened again:
 * then its date, line prices and exact total stay as saved.
 */
function NewInvoice({ data, editing, onSaved, onCancel, goMe }: {
  data: Data; editing?: Invoice; onSaved: (inv: Invoice) => void; onCancel?: () => void; goMe: () => void;
}) {
  const { t, lang } = useT();
  const [init] = useState<FormState>(() => (editing ? { date: editing.date, ...sameContent(editing) } : loadForm()));
  const [date, setDate] = useState(init.date);
  const [buyer, setBuyer] = useState<Party>(init.buyer);
  const [lines, setLines] = useState<Line[]>(init.lines);
  const [note, setNote] = useState(init.note);
  // Discount: a percent (quick buttons or typed), or the agreed total, which then gives the percent.
  const [discMode, setDiscMode] = useState<"pct" | "total">(init.discMode);
  const [pctText, setPctText] = useState(init.pctText);
  const [totalText, setTotalText] = useState(init.totalText);
  const [vatIncluded, setVatIncluded] = useState(init.vatIncluded);
  const [corrects, setCorrects] = useState(editing ? editing.corrects : init.corrects);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!editing) saveForm({ date, buyer, lines, note, discMode, pctText, totalText, vatIncluded, corrects });
  }, [editing, date, buyer, lines, note, discMode, pctText, totalText, vatIncluded, corrects]);
  const startOver = () => {
    const b = blankForm();
    setDate(b.date); setBuyer(b.buyer); setLines(b.lines); setNote(b.note);
    setDiscMode(b.discMode); setPctText(b.pctText); setTotalText(b.totalText); setVatIncluded(b.vatIncluded); setCorrects(undefined); setTried(false);
  };
  const touched = !!corrects || !!note || !!buyer.name || lines.some((l) => l.name);

  if (!data.seller) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p>{t.app.invoice.needSeller}</p>
        <button className={btn} onClick={goMe}>{t.app.invoice.fillSeller}</button>
      </div>
    );
  }

  const totals = lines.map((l) => lineTotalTetri(l.qty, l.price));
  const subtotal = totals.reduce<number>((s, t) => s + (t ?? 0), 0);
  let discount = 0;
  let discountPct = 0;
  let discountError = "";
  if (discMode === "pct") {
    const p = pctText.trim() ? parseDiscountPct(pctText) : 0;
    if (p === null) discountError = t.app.invoice.discountPctError;
    else ({ discountPct, discount } = { discountPct: p, discount: discountTetri(subtotal, p) });
  } else if (totalText.trim()) {
    const agreed = priceToTetri(totalText);
    if (agreed === null || agreed > subtotal) discountError = t.app.invoice.agreedTotalError;
    else ({ pct: discountPct, discount } = discountFromTotal(subtotal, agreed));
  }
  // VAT after the discount (ADR-27); an agreed total is before any VAT added on top.
  const net = subtotal - discount;
  const vatOn = !!data.seller.vatPayer;
  const vat = vatOn ? vatTetri(net, vatIncluded) : 0;
  const total = vatIncluded ? net : net + vat;
  const productOf = (l: Line) => data.products.find((p) => p.name === l.name) ?? null;
  const linesOk = lines.every((l, i) => productOf(l) !== null && totals[i] !== null);
  const ok = partyOk(buyer) && linesOk && !discountError && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const nextNumber = invoiceNumber(/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIso(), editing ? counterOf(editing.number) : data.counter + 1);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const pickedCustomer = data.customers.find((c) => c.id === buyer.id) ?? null;

  const pickProduct = (i: number, p: Product | null) =>
    setLine(i, p ? { name: p.name, unit: p.unit, price: p.price } : { name: "", unit: "", price: "" });

  const save = () => {
    setTried(true);
    if (!ok) return;
    const buyerClean = cleanParty(buyer);
    let saved = null as Invoice | null;
    update((d) => {
      const fields = {
        date,
        seller: d.seller!,
        buyer: buyerClean,
        lines: lines.map((l) => ({ ...l, name: l.name.trim() })),
        totalTetri: total,
        subtotalTetri: subtotal,
        discountPct,
        ...(vatOn ? { vatTetri: vat, vatIncluded } : {}),
        note,
        ...(corrects ? { corrects } : {}),
      };
      // Remember the customer (by ID code) so it is never typed twice. Products are only
      // picked from the list, so the list itself doesn't change here.
      const customers = [...d.customers.filter((c) => c.code !== buyerClean.code), buyerClean];
      if (editing) {
        const r = editDraft(d, editing.number, fields);
        saved = r.inv;
        return { ...r.data, customers };
      }
      const counter = d.counter + 1;
      const inv: Invoice = { ...fields, number: invoiceNumber(date, counter), status: "draft" };
      saved = inv;
      return { ...d, counter, invoices: [inv, ...d.invoices], customers };
    });
    if (!saved) return;
    if (!editing) sessionStorage.removeItem(formKey());
    onSaved(saved);
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <Field label={t.app.invoice.date}>
          <DatePicker className={input} value={date} onChange={setDate} aria-label={t.app.invoice.date} locale={lang} labels={t.datePicker} />
        </Field>
        <div className="text-sm">{t.app.invoice.number}: <b>{nextNumber}</b></div>
        {!editing && touched && <button className="ml-auto text-sm opacity-70 hover:opacity-100 hover:underline" onClick={startOver}>{t.app.invoice.startOver}</button>}
      </div>
      {corrects && (
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-800 dark:bg-amber-950/40">
          {fmt(t.app.status.correctsNote, { n: corrects })}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">{t.app.invoice.buyer}</h2>
          {data.customers.length > 0 && (
            <div className="min-w-64 flex-1 sm:max-w-sm">
              <Combobox
                items={data.customers}
                getKey={(c) => c.id}
                fields={(c) => [c.name, c.code]}
                value={pickedCustomer}
                onSelect={(c) => setBuyer(c ? { ...c } : emptyParty())}
                placeholder={t.app.invoice.searchCustomer}
                aria-label={t.app.invoice.searchCustomerAria}
                emptyText={t.combobox.empty}
                clearLabel={t.combobox.clear}
                className={input}
              />
            </div>
          )}
          <button className={btn2} title={t.app.invoice.newCustomerHint} onClick={() => setBuyer(emptyParty())}>{t.app.invoice.newCustomer}</button>
        </div>
        <PartyFields p={buyer} set={setBuyer} showAll={tried} />
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t.app.invoice.items}</h2>
        {data.products.length === 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-700 dark:bg-amber-950/40">
            {t.app.invoice.noProducts}
            <button className={btn2} onClick={() => go("products")}>{t.app.invoice.addProducts}</button>
          </div>
        )}
        <div className="hidden grid-cols-[1fr_4rem_5rem_6rem_6rem_2rem] gap-2 text-xs opacity-70 sm:grid">
          <span>{t.app.invoice.colName}</span><span>{t.app.invoice.colUnit}</span><span>{t.app.invoice.colQty}</span><span>{t.app.invoice.colPrice}</span><span className="text-right">{t.app.invoice.colTotal}</span><span />
        </div>
        {lines.map((l, i) => (
          // Phones: product + ✕ on the first row, unit · qty · price · total on the second.
          <div key={i} className="grid grid-cols-[3rem_5rem_minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-x-2 gap-y-1.5 border-b border-slate-200 pb-2 sm:grid-cols-[minmax(0,1fr)_4rem_5rem_6rem_6rem_2rem] sm:gap-2 sm:border-0 sm:pb-0 dark:border-slate-800">
            <div className="col-span-4 min-w-0 sm:col-span-1">
            <Combobox
              items={data.products}
              getKey={(p) => p.id}
              fields={(p) => [p.name, `${p.price} ₾ / ${p.unit}`]}
              value={productOf(l)}
              onSelect={(p) => pickProduct(i, p)}
              placeholder={t.app.invoice.productPlaceholder}
              aria-label={fmt(t.app.invoice.lineAria, { n: i + 1 })}
              emptyText={t.combobox.empty}
              clearLabel={t.combobox.clear}
              invalid={tried && !productOf(l)}
              className={input}
              footer={
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go("products")}
                  className="w-full px-3 py-2 text-left text-sm text-blue-600 hover:bg-slate-100 dark:text-blue-400 dark:hover:bg-slate-800"
                >
                  {t.app.invoice.newProductInList}
                </button>
              }
            />
            </div>
            <button aria-label={t.app.delete} className="justify-self-end opacity-50 hover:opacity-100 sm:order-last sm:justify-self-auto" onClick={() => setLines((ls) => ls.length > 1 ? ls.filter((_, j) => j !== i) : [blankLine()])}>✕</button>
            {/* Unit and price come from the product list and can't be typed here */}
            <span className="truncate text-sm text-slate-600 dark:text-slate-300">{l.unit || "—"}</span>
            <NumberInput className={input} decimals={3} value={l.qty} onChange={(e) => setLine(i, { qty: sanitizeAmountInput(e.target.value) })} />
            <span className="truncate text-right text-sm text-slate-600 dark:text-slate-300"><span className="sm:hidden" aria-hidden="true">× </span>{l.price ? formatTetri(priceToTetri(l.price) ?? 0) : "—"}</span>
            <span className="col-span-2 truncate text-right text-sm sm:col-span-1"><span className="sm:hidden" aria-hidden="true">= </span>{totals[i] === null ? "—" : formatTetri(totals[i]!)}</span>
          </div>
        ))}
        {/* An invoice fits at most 2 A4 pages (ADR-14): no 41st line */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            className={`${btn2} disabled:opacity-40`}
            disabled={lines.length >= MAX_INVOICE_LINES}
            onClick={() => setLines((ls) => (ls.length < MAX_INVOICE_LINES ? [...ls, blankLine()] : ls))}
          >
            {t.app.invoice.addLine}
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {fmt(t.app.invoice.lineCount, { n: lines.length, max: MAX_INVOICE_LINES })}
          </span>
          {lines.length >= MAX_INVOICE_LINES && (
            <span role="status" className="text-sm text-amber-700 dark:text-amber-400">
              {fmt(t.app.invoice.invoiceFull, { max: MAX_INVOICE_LINES })}
            </span>
          )}
        </div>
        <QuickProduct
          products={data.products}
          full={lines.length >= MAX_INVOICE_LINES && lines.every((l) => l.name)}
          onAdded={(p) =>
            setLines((ls) => {
              // Fill the first empty line, else add one.
              const i = ls.findIndex((l) => !l.name);
              const line = { name: p.name, unit: p.unit, qty: i >= 0 ? ls[i].qty : "1", price: p.price };
              return i >= 0 ? ls.map((l, j) => (j === i ? line : l)) : [...ls, line];
            })
          }
        />
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span id="discount-label" className="text-xs text-slate-600 dark:text-slate-300">{t.app.invoice.discount}</span>
            <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-labelledby="discount-label">
              {DISCOUNTS.map((p) => {
                const on = discMode === "pct" && (pctText.trim() ? parseDiscountPct(pctText) : 0) === p;
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setDiscMode("pct");
                      setPctText(p ? String(p) : "");
                    }}
                    className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
                      on
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                    }`}
                  >
                    {p === 0 ? t.app.invoice.discountNone : `${p}%`}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 items-end gap-3 sm:flex">
              <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                {t.app.invoice.discountCustom}
                <input
                  className={`${input} sm:w-24`}
                  inputMode="decimal"
                  value={discMode === "pct" ? pctText : ""}
                  placeholder={discMode === "total" && discount ? formatPct(discountPct) : "0"}
                  aria-invalid={discMode === "pct" && !!discountError}
                  onChange={(e) => {
                    setDiscMode("pct");
                    setPctText(e.target.value);
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                {t.app.invoice.agreedTotal}
                <input
                  className={`${input} sm:w-32`}
                  inputMode="decimal"
                  value={discMode === "total" ? totalText : ""}
                  placeholder={formatTetri(net)}
                  aria-invalid={discMode === "total" && !!discountError}
                  onChange={(e) => {
                    setDiscMode("total");
                    setTotalText(e.target.value);
                  }}
                />
              </label>
            </div>
            {discountError && (
              <span role="alert" className="text-sm text-red-600 dark:text-red-400">{discountError}</span>
            )}
            {vatOn && (
              <div className="mt-2 flex flex-col gap-1.5">
                <span id="vat-label" className="text-xs text-slate-600 dark:text-slate-300">{fmt(t.app.invoice.vat, { pct: VAT_PCT })}</span>
                <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-labelledby="vat-label">
                  {([true, false] as const).map((inc) => (
                    <button
                      key={String(inc)}
                      type="button"
                      role="radio"
                      aria-checked={vatIncluded === inc}
                      onClick={() => setVatIncluded(inc)}
                      className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
                        vatIncluded === inc
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                      }`}
                    >
                      {inc ? t.app.invoice.vatIncluded : t.app.invoice.vatOnTop}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-right text-sm">
            {(discount > 0 || total !== subtotal) && (
              <>
                <dt className="text-slate-600 dark:text-slate-300">{t.app.invoice.subtotal}</dt>
                <dd>{formatTetri(subtotal)} ₾</dd>
              </>
            )}
            {discount > 0 && (
              <>
                <dt className="text-slate-600 dark:text-slate-300">{fmt(t.app.invoice.discountRow, { pct: formatPct(discountPct) })}</dt>
                <dd className="text-emerald-600 dark:text-emerald-400">−{formatTetri(discount)} ₾</dd>
              </>
            )}
            {vatOn && !vatIncluded && (
              <>
                <dt className="text-slate-600 dark:text-slate-300">{fmt(t.app.invoice.vatRow, { pct: VAT_PCT })}</dt>
                <dd>+{formatTetri(vat)} ₾</dd>
              </>
            )}
            <dt className="self-end font-semibold">{t.app.invoice.toPay}</dt>
            <dd className="text-lg font-bold">{formatTetri(total)} ₾</dd>
            {vatOn && vatIncluded && (
              <>
                <dt className="text-xs text-slate-600 dark:text-slate-300">{fmt(t.app.invoice.vatIncludedRow, { pct: VAT_PCT })}</dt>
                <dd className="text-xs">{formatTetri(vat)} ₾</dd>
              </>
            )}
          </dl>
        </div>
      </div>

      <Field label={t.app.invoice.note}>
        <TextArea className={input} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      <div className="flex items-center gap-3">
        <button className={btn} onClick={save}>{editing ? t.app.status.saveDraft : t.app.invoice.saveAndView}</button>
        {onCancel && <button className={btn2} onClick={onCancel}>{t.app.cancel}</button>}
        {tried && !ok && (
          <span role="alert" className="text-sm text-red-600">
            {!partyOk(buyer) ? t.app.fixFields : t.app.invoice.pickAllLines}
          </span>
        )}
      </div>
    </section>
  );
}

/* ---------- invoice list with search & filters ---------- */

const PAGE = 50;

function InvoiceList({ data, open, copy }: { data: Data; open: (i: Invoice) => void; copy: (i: Invoice) => void }) {
  const { t, lang } = useT();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState<{ by: "date" | "amount"; dir: "asc" | "desc" }>({ by: "date", dir: "desc" });
  const [status, setStatus] = useState<Status | "">("");
  // Render a page at a time: hundreds of rows at once are slow and hard to scan.
  const [limit, setLimit] = useState(PAGE);
  const filtering = !!(q || from || to || min || max || status);
  const clear = () => { setQ(""); setFrom(""); setTo(""); setMin(""); setMax(""); setStatus(""); setLimit(PAGE); };

  const needle = q.trim().toLowerCase();
  const minT = min ? priceToTetri(min) : null;
  const maxT = max ? priceToTetri(max) : null;
  const rows = data.invoices.filter((inv) =>
    (!needle ||
      [inv.number, inv.buyer.name, inv.buyer.code, ...inv.lines.map((l) => l.name)]
        .some((s) => s.toLowerCase().includes(needle))) &&
    (!from || inv.date >= from) &&
    (!to || inv.date <= to) &&
    (minT === null || inv.totalTetri >= minT) &&
    (maxT === null || inv.totalTetri <= maxT) &&
    (!status || statusOf(inv) === status),
  );
  // Same date → by running counter (the N in YYYYMMDD-N), so the order is the order of issue.
  const byCounter = (a: Invoice, b: Invoice) => counterOf(a.number) - counterOf(b.number);
  const sign = sort.dir === "asc" ? 1 : -1;
  rows.sort((a, b) =>
    sign * (sort.by === "amount"
      ? amountNow(a) - amountNow(b) || a.date.localeCompare(b.date) || byCounter(a, b)
      : a.date.localeCompare(b.date) || byCounter(a, b)),
  );
  // Drafts are not money yet; a cancelled invoice counts as 0.
  const sum = rows.reduce((s, r) => s + (isDraft(r) ? 0 : amountNow(r)), 0);
  const statusLabel: Record<Status, string> = {
    draft: t.app.status.draft, unpaid: t.app.status.unpaid, paid: t.app.status.paid, cancelled: t.app.status.cancelled,
  };
  const badge = (inv: Invoice) => {
    const st = statusOf(inv);
    const cls = {
      draft: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
      cancelled: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
      paid: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
      unpaid: "",
    }[st];
    const label = st === "unpaid" ? null : statusLabel[st]; // unpaid is the normal state: no badge
    return label && <span className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
  };
  const amount = (inv: Invoice) => (
    // Cancelled: the old amount crossed out, then what it is worth now
    inv.cancelledOn
      ? <span><span className="mr-1.5 text-xs line-through opacity-50">{formatTetri(inv.totalTetri)}</span>{formatTetri(0)}</span>
      : <span>{formatTetri(inv.totalTetri)}</span>
  );
  // Click a column: newest / biggest first; click again to flip.
  const ariaSort = (by: "date" | "amount") => (sort.by === by ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
  const sortButton = (by: "date" | "amount", label: string) => {
    const on = sort.by === by;
    return (
        <button
          type="button"
          className={`inline-flex items-center gap-1 hover:opacity-100 ${on ? "font-semibold opacity-100" : ""}`}
          title={t.app.list.sortHint}
          onClick={() => setSort({ by, dir: on && sort.dir === "desc" ? "asc" : "desc" })}
        >
          {label}
          <span aria-hidden="true" className={on ? "" : "opacity-40"}>{on && sort.dir === "asc" ? "↑" : "↓"}</span>
        </button>
    );
  };

  const shown = rows.slice(0, limit);
  const remove = (inv: Invoice) => {
    if (confirm(fmt(t.app.list.confirmDelete, { n: inv.number }))) update((d) => deleteDraft(d, inv.number));
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        <div className="col-span-2 sm:col-span-1">
        <Field label={t.app.list.search}>
          <TextInput className={input} value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        </div>
        <Field label={t.app.list.dateFrom}><DatePicker className={input} clearable placeholder={t.app.list.any} max={to || undefined} value={from} onChange={setFrom} aria-label={t.app.list.dateFrom} locale={lang} labels={t.datePicker} /></Field>
        <Field label={t.app.list.dateTo}><DatePicker className={input} clearable placeholder={t.app.list.any} min={from || undefined} value={to} onChange={setTo} aria-label={t.app.list.dateTo} locale={lang} labels={t.datePicker} /></Field>
        <Field label={t.app.list.amountMin}><NumberInput className={input} value={min} onChange={(e) => setMin(sanitizeAmountInput(e.target.value))} /></Field>
        <Field label={t.app.list.amountMax}><NumberInput className={input} value={max} onChange={(e) => setMax(sanitizeAmountInput(e.target.value))} /></Field>
        <div className="col-span-2 sm:col-span-1">
        <Field label={t.app.list.status}>
          <select className={input} value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
            <option value="">{t.app.list.statusAll}</option>
            {(["draft", "unpaid", "paid", "cancelled"] as const).map((k) => <option key={k} value={k}>{statusLabel[k]}</option>)}
          </select>
        </Field>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-3 text-sm">
        <span className="opacity-70">{fmt(t.app.list.found, { n: rows.length, sum: formatTetri(sum) })}</span>
        {filtering && <button className="text-blue-600 hover:underline" onClick={clear}>{t.app.list.clearFilters}</button>}
        {rows.length > 0 && <button className="text-blue-600 hover:underline" onClick={() => downloadCsv(`invoices-${todayIso()}.csv`, invoicesTable(rows))}>{t.app.list.exportCsv}</button>}
      </div>
      {/* Phones: one card per invoice and sort buttons; the table needs more width than a phone has. */}
      <div className="flex items-center gap-3 text-sm sm:hidden">
        <span className="opacity-70">{t.app.list.sortBy}</span>
        {sortButton("date", t.app.list.colDate)}
        {sortButton("amount", t.app.list.colAmount)}
      </div>
      <ul className="divide-y divide-gray-200 text-sm sm:hidden dark:divide-gray-800">
        {shown.map((inv) => (
          <li key={inv.number} className="flex flex-col gap-1 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span><button className="font-medium text-blue-600 hover:underline" onClick={() => open(inv)}>{inv.number}</button>{badge(inv)}</span>
              <span className="font-semibold tabular-nums">{amount(inv)} ₾</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-slate-600 dark:text-slate-300">
              <span className="min-w-0 truncate">{inv.buyer.name}</span>
              <span className="shrink-0 text-xs tabular-nums">{inv.date.split("-").reverse().join(".")}</span>
            </div>
            <div className="flex justify-end gap-4 pt-1">
              <button className="text-xs opacity-70 hover:opacity-100" onClick={() => copy(inv)}>{t.app.list.copyAsNew}</button>
              {isDraft(inv) && <button className="text-xs text-red-600 opacity-70 hover:opacity-100" onClick={() => remove(inv)}>{t.app.delete}</button>}
            </div>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b text-left opacity-70">
            <th className="py-1">{t.app.list.colNumber}</th>
            <th aria-sort={ariaSort("date")}>{sortButton("date", t.app.list.colDate)}</th>
            <th>{t.app.list.colBuyer}</th>
            <th className="text-right" aria-sort={ariaSort("amount")}>{sortButton("amount", t.app.list.colAmount)}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {shown.map((inv) => (
            <tr key={inv.number} className="border-b border-gray-200 dark:border-gray-800">
              <td className="py-1.5"><button className="text-blue-600 hover:underline" onClick={() => open(inv)}>{inv.number}</button>{badge(inv)}</td>
              <td>{inv.date.split("-").reverse().join(".")}</td>
              <td>{inv.buyer.name} <span className="opacity-50">{inv.buyer.code}</span></td>
              <td className="text-right tabular-nums">{amount(inv)}</td>
              <td className="space-x-2 text-right">
                <button className="text-xs opacity-60 hover:opacity-100" onClick={() => copy(inv)}>{t.app.list.copyAsNew}</button>
                {isDraft(inv) && <button className="text-xs text-red-600 opacity-60 hover:opacity-100" onClick={() => remove(inv)}>{t.app.delete}</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button className={`${btn2} self-center`} onClick={() => setLimit(limit + PAGE)}>
          {fmt(t.app.list.showMore, { n: Math.min(PAGE, rows.length - limit) })}
        </button>
      )}
      {data.invoices.length === 0 && <p className="text-sm opacity-60">{t.app.list.empty}</p>}
    </section>
  );
}

/* ---------- saved customers & products ---------- */

function Customers({ data }: { data: Data }) {
  const { t } = useT();
  const [edit, setEdit] = useState<Party | null>(null);
  const [tried, setTried] = useState(false);
  const [q, setQ] = useState("");
  // Same search as the buyer picker: name or ID code, Latin typing finds Georgian names.
  const shown = q.trim()
    ? searchIndex(buildIndex(data.customers, (c) => [c.name, c.code]), q, Infinity).map((m) => m.item)
    : data.customers;
  const open = (p: Party | null) => { setEdit(p); setTried(false); };
  const save = () => {
    if (!edit) return;
    setTried(true);
    if (!partyOk(edit)) return;
    const c = cleanParty(edit);
    update((d) => ({ ...d, customers: [...d.customers.filter((x) => x.id !== c.id), c] }));
    open(null);
  };
  return (
    <section className="flex flex-col gap-4">
      {edit ? (
        <>
          <PartyFields p={edit} set={setEdit} showAll={tried} />
          <div className="flex items-center gap-2">
            <button className={btn} onClick={save}>{t.app.save}</button>
            <button className={btn2} onClick={() => open(null)}>{t.app.cancel}</button>
            {tried && !partyOk(edit) && <span role="alert" className="text-sm text-red-600">{t.app.fixFields}</span>}
          </div>
        </>
      ) : (
        <button className={`${btn} self-start`} onClick={() => open(emptyParty())}>{t.app.invoice.newCustomer}</button>
      )}
      {data.customers.length > 0 && (
        <div className="max-w-md">
          <Field label={t.app.customers.search}>
            <TextInput className={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
        </div>
      )}
      <ul className="divide-y divide-gray-200 text-sm dark:divide-gray-800">
        {shown.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2">
            <span className="flex-1">{c.name} <span className="opacity-50">{c.code} {c.address}</span></span>
            <button className="text-xs opacity-60 hover:opacity-100" onClick={() => open({ ...c })}>{t.app.edit}</button>
            <button className="text-xs text-red-600 opacity-60 hover:opacity-100" onClick={() => { if (confirm(fmt(t.app.confirmDeleteItem, { name: c.name }))) update((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== c.id) })); }}>{t.app.delete}</button>
          </li>
        ))}
      </ul>
      {data.customers.length === 0 && <p className="text-sm opacity-60">{t.app.customers.empty}</p>}
      {data.customers.length > 0 && shown.length === 0 && <p role="status" className="text-sm opacity-60">{t.app.customers.noMatch}</p>}
    </section>
  );
}

function Products({ data }: { data: Data }) {
  const { t } = useT();
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("ც");
  const [price, setPrice] = useState("");
  // Price edit in place; saved invoices keep their own copy of the price, so they don't change.
  const [editing, setEditing] = useState<{ id: string; price: string } | null>(null);
  const [q, setQ] = useState("");
  const shown = q.trim() ? searchIndex(buildIndex(data.products, (p) => [p.name]), q, Infinity).map((m) => m.item) : data.products;
  const ok = name.trim() !== "" && priceToTetri(price) !== null;
  const editOk = editing !== null && priceToTetri(editing.price) !== null;
  const saveEdit = () => {
    if (!editing || !editOk) return;
    update((d) => ({ ...d, products: d.products.map((x) => (x.id === editing.id ? { ...x, price: editing.price } : x)) }));
    setEditing(null);
  };
  const add = () => {
    update((d) => ({
      ...d,
      products: [...d.products.filter((p) => p.name !== name.trim()), { id: newId(), name: name.trim(), unit, price }],
    }));
    setName("");
    setPrice("");
  };
  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_auto]">
        <Field label={t.app.products.name}><TextInput className={input} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t.app.products.unit}><TextInput className={input} value={unit} onChange={(e) => setUnit(e.target.value)} /></Field>
        <Field label={t.app.products.price}><NumberInput className={input} value={price} onChange={(e) => setPrice(sanitizeAmountInput(e.target.value))} /></Field>
        <button className={btn} disabled={!ok} onClick={add}>{t.app.products.add}</button>
      </div>
      <p className="-mt-2 text-xs opacity-60">{t.app.products.hint}</p>
      {data.products.length > 0 && (
        <div className="max-w-md">
          <Field label={t.app.products.search}>
            <TextInput className={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
        </div>
      )}
      <ul className="divide-y divide-gray-200 text-sm dark:divide-gray-800">
        {shown.map((p) => (
          // Phones: name · unit · price on one line, the buttons on the next.
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="min-w-0 flex-1 break-words">{p.name}</span>
            <span className="opacity-60">{p.unit}</span>
            {editing?.id === p.id ? (
              <NumberInput
                className={`${input} w-24 text-right`}
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
                aria-label={`${t.app.products.price}: ${p.name}`}
                aria-invalid={!editOk}
                value={editing.price}
                onChange={(e) => setEditing({ id: p.id, price: sanitizeAmountInput(e.target.value) })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveEdit();
                  if (e.key === "Escape") setEditing(null);
                }}
              />
            ) : (
              <span className="w-20 text-right tabular-nums">{formatTetri(priceToTetri(p.price) ?? 0)} ₾</span>
            )}
            <div className="flex basis-full justify-end gap-4 sm:basis-auto sm:gap-3">
              {editing?.id === p.id ? (
                <>
                  <button className="text-xs font-medium text-blue-600 disabled:opacity-40" disabled={!editOk} onClick={saveEdit}>{t.app.save}</button>
                  <button className="text-xs opacity-60 hover:opacity-100" onClick={() => setEditing(null)}>{t.app.cancel}</button>
                </>
              ) : (
                <button className="text-xs text-blue-600 opacity-70 hover:opacity-100" aria-label={`${t.app.products.editPrice}: ${p.name}`} onClick={() => setEditing({ id: p.id, price: p.price })}>{t.app.products.editPrice}</button>
              )}
              <button className="text-xs text-red-600 opacity-60 hover:opacity-100" onClick={() => { if (confirm(fmt(t.app.confirmDeleteItem, { name: p.name }))) update((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) })); }}>{t.app.delete}</button>
            </div>
          </li>
        ))}
      </ul>
      {data.products.length === 0 && <p className="text-sm opacity-60">{t.app.products.empty}</p>}
      {data.products.length > 0 && shown.length === 0 && <p role="status" className="text-sm opacity-60">{t.app.products.noMatch}</p>}
    </section>
  );
}
