"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { formatTetri, priceToTetri } from "@/lib/invoice";
import { gmailUrl, invoiceEmail, mailtoUrl } from "@/lib/sendInvoice";
import { validateEmail } from "@/lib/validate";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { printInvoice, type InvoiceStyle } from "../InvoiceView";
import { cancel, deleteDraft, isDraft, issue, setPaid } from "@/lib/invoiceStatus";
import { formatDisplayDate } from "@/lib/calendar";
import { DatePicker } from "../DatePicker";
import { go, openInvoice } from "../shell/nav";
import { type Invoice, type Party, type Product, todayIso, update } from "../store";
import { input, btn, btn2 } from "./ui";
import { Field } from "./Me";
import { startCorrection } from "./NewInvoice";

/**
 * Back, Print and PDF. Both Print and PDF open the browser's print dialog, so a click
 * first asks for the style: in color, or black and white (saves ink when printing).
 */
export function PrintActions({ inv, customers }: { inv: Invoice; customers: Party[] }) {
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

export function StatusBar({ inv, replacedBy, onEdit }: { inv: Invoice; replacedBy?: string; onEdit: () => void }) {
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
export function PriceChanges({ inv, products }: { inv: Invoice; products: Product[] }) {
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
export function FitToWidth({ children }: { children: React.ReactNode }) {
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
