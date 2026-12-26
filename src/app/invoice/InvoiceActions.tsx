"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { formatTetri, priceToTetri } from "@/lib/invoice";
import { gmailUrl, invoiceEmail, mailtoUrl } from "@/lib/sendInvoice";
import { validateEmail } from "@/lib/validate";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { printInvoice, type InvoiceStyle } from "../InvoiceView";
import { cancel, correct as correctInvoice, deleteDraft, isDraft, issue, setPaid } from "@/lib/invoiceStatus";
import { formatDisplayDate } from "@/lib/calendar";
import { DatePicker } from "../DatePicker";
import { go, openInvoice } from "../shell/nav";
import { type Invoice, type Party, type Product, todayIso, update } from "../store";
import { input, btn, btn2, tap } from "./ui";
import { Field } from "./Me";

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
  const printBtn = useRef<HTMLButtonElement>(null);
  const pdfBtn = useRef<HTMLButtonElement>(null);
  const openerOf = (k: "print" | "pdf" | null) => (k === "pdf" ? pdfBtn : printBtn);
  const toggle = (k: "print" | "pdf") => {
    setPicking(picking === k ? null : k);
    setIssueIt(null);
  };
  // Escape or Cancel closes the question and gives focus back to the button that opened it.
  const dismiss = () => {
    flushSync(() => { setPicking(null); setIssueIt(null); });
    openerOf(picking).current?.focus();
  };
  const onEscape = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); dismiss(); }
  };
  const run = (style: InvoiceStyle) => {
    const opener = openerOf(picking);
    const offerSend = picking === "pdf" && (!draft || !!issueIt);
    setPicking(null);
    setIssueIt(null);
    setSending(offerSend);
    // flushSync: the sheet must lose its DRAFT mark before the print dialog takes the picture
    if (draft && issueIt) flushSync(() => update((d) => issue(d, inv.number)));
    printInvoice(style, fmt(t.app.fileName, { n: inv.number }));
    if (!offerSend) opener.current?.focus(); // the question is gone: keep focus where the user was
  };
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <button className={btn2} onClick={() => go("list")}>{t.app.back}</button>
      <button ref={printBtn} className={btn2} aria-expanded={picking === "print"} onClick={() => toggle("print")}>{t.app.print}</button>
      <button ref={pdfBtn} className={btn} title={t.app.pdfHint} aria-expanded={picking === "pdf"} onClick={() => toggle("pdf")}>{t.app.savePdf}</button>
      {!draft && !inv.cancelledOn && (
        <button className={btn2} aria-expanded={sending} onClick={() => { setSending(!sending); setPicking(null); }}>{t.app.send.button}</button>
      )}
      {sending && !picking && !isDraft(inv) && !inv.cancelledOn ? (
        <SendToClient inv={inv} customers={customers} onClose={() => setSending(false)} />
      ) : picking && draft && issueIt === null ? (
        <div role="group" aria-label={t.app.status.chooseIssue} onKeyDown={onEscape} className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{t.app.status.chooseIssue}</span>
          <button className={btn2} autoFocus onClick={() => setIssueIt(true)}>{t.app.status.issuePrint}</button>
          <button className={btn2} onClick={() => setIssueIt(false)}>{t.app.status.printDraft}</button>
          <button className={btn2} onClick={dismiss}>{t.app.cancel}</button>
        </div>
      ) : picking ? (
        <div role="group" aria-label={picking === "pdf" ? t.app.status.chooseStylePdf : t.app.status.chooseStylePrint} onKeyDown={onEscape} className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{picking === "pdf" ? t.app.status.chooseStylePdf : t.app.status.chooseStylePrint}</span>
          <button className={btn2} autoFocus onClick={() => run("color")}>{t.app.styleColor}</button>
          <button className={btn2} onClick={() => run("plain")}>{t.app.stylePlain}</button>
          <button className={btn2} onClick={dismiss}>{t.app.cancel}</button>
        </div>
      ) : (
        <span className="text-xs text-slate-600 dark:text-slate-300">{t.app.printPlainHint}</span>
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
      <button className={`${tap} text-sm text-slate-600 dark:text-slate-300`} onClick={onClose}>{t.app.cancel}</button>
    </div>
  );
}

/** On-screen state of a saved invoice and what can be done with it (ADR-23). Never printed. */
// Printed on the (Georgian) invoice when "Correct" cancels it.
const EDIT_NEXT = "invoice-desk:edit-next"; // sessionStorage: the draft "Correct" made, to open in the editor
const CORRECTED_REASON = "შესწორებულია, ცვლის ახალი ინვოისი";

export function StatusBar({ inv, replacedBy, onEdit }: { inv: Invoice; replacedBy?: string; onEdit: () => void }) {
  const { t, lang } = useT();
  // Never before the invoice date (ADR-24) and never in the future; an invoice dated ahead can only be paid on its date.
  const lastPayDate = todayIso() > inv.date ? todayIso() : inv.date;
  const [payDate, setPayDate] = useState(lastPayDate);
  const [cancelling, setCancelling] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const issueBtn = useRef<HTMLButtonElement>(null);
  const payBtn = useRef<HTMLButtonElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const payLabel = useId();
  const issueLabel = useId();
  // Focus lands here when the invoice opens (after "Save and view", a click in the list) and after a confirmed step,
  // whose button disappears; the box reads as the invoice's status.
  const focusRoot = () => rootRef.current?.focus();
  useEffect(() => {
    focusRoot();
    // "Correct" saved the replacement draft already: open it for editing straight away.
    if (isDraft(inv) && sessionStorage.getItem(EDIT_NEXT) === inv.number) {
      sessionStorage.removeItem(EDIT_NEXT);
      onEdit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per invoice (InvoiceApp gives each its own key)
  }, [inv.number]);
  // Escape (or Back) closes an open step and returns focus to the button that opened it. Escape inside the date popover only closes that.
  const closeStep = (opener: "issue" | "pay" | "cancel") => {
    flushSync(() => { setStep(null); setCancelling(false); });
    ({ issue: issueBtn, pay: payBtn, cancel: cancelBtn })[opener].current?.focus();
  };
  const onEscape = (e: React.KeyboardEvent, opener: "issue" | "pay" | "cancel") => {
    if (e.key === "Escape" && !(e.target as HTMLElement).closest('[role="dialog"]')) { e.stopPropagation(); closeStep(opener); }
  };
  // The step's button is about to disappear: run the change, then move focus to the status box.
  const confirmStep = (change: () => void) => {
    flushSync(() => { change(); setStep(null); setCancelling(false); });
    focusRoot();
  };
  // Issue and Mark as paid are confirmed on the page, not with confirm(): some browsers auto-accept dialogs.
  const [step, setStep] = useState<"issue" | "pay" | null>(null);
  const stepBox = "flex basis-full flex-wrap items-center gap-2 border-t border-gray-200 pt-2 dark:border-gray-800";
  const [reason, setReason] = useState("");
  const s = t.app.status;
  const box = "flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm print:hidden";
  const link = (n: string) => <button className={`${tap} font-medium text-blue-700 dark:text-blue-400`} onClick={() => openInvoice(n)}>{n}</button>;
  if (isDraft(inv)) {
    return (
      <div ref={rootRef} tabIndex={-1} className={`${box} border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40`}>
        <span className="min-w-0 flex-1 basis-64">{s.draftNote}{inv.corrects && <> · {s.replaces} {link(inv.corrects)}</>}</span>
        <button className={btn2} onClick={onEdit}>{t.app.edit}</button>
        <button ref={issueBtn} className={btn2} aria-expanded={step === "issue"} onClick={() => setStep("issue")}>{s.issue}</button>
        <button className={`${tap} text-sm text-red-700 dark:text-red-400`} onClick={() => {
          if (!confirm(fmt(t.app.list.confirmDelete, { n: inv.number }))) return;
          update((d) => deleteDraft(d, inv.number));
          go("list");
        }}>{t.app.delete}</button>
        {step === "issue" && (
          <div role="group" aria-labelledby={issueLabel} onKeyDown={(e) => onEscape(e, "issue")} className={stepBox}>
            <span id={issueLabel} className="min-w-0 flex-1 basis-56">{fmt(s.issueConfirm, { n: inv.number })}</span>
            <button className={btn} autoFocus onClick={() => confirmStep(() => update((d) => issue(d, inv.number)))}>{s.issueConfirmButton}</button>
            <button className={btn2} onClick={() => closeStep("issue")}>{t.app.back}</button>
          </div>
        )}
      </div>
    );
  }
  if (inv.cancelledOn) {
    return (
      <div ref={rootRef} tabIndex={-1} className={`${box} border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40`}>
        <span className="min-w-0 flex-1 basis-64">
          {fmt(s.cancelledNote, { date: formatDisplayDate(inv.cancelledOn, lang), was: formatTetri(inv.totalTetri) })}
          {inv.cancelReason && <> {s.reason}: <b>{inv.cancelReason}</b></>}
          {replacedBy && <> · {s.replacedBy} {link(replacedBy)}</>}
        </span>
      </div>
    );
  }
  // "Correct" = cancel + a new saved draft with the same content, in one step (ADR-24); the draft opens in the editor.
  const correct = () => {
    if (!confirm(fmt(s.correctConfirm, { n: inv.number }))) return;
    let draft = null as Invoice | null;
    const stored = update((d) => {
      const r = correctInvoice(d, inv.number, CORRECTED_REASON, todayIso());
      draft = r.draft;
      return r.data;
    });
    if (!draft || !stored) return;
    sessionStorage.setItem(EDIT_NEXT, (draft as Invoice).number);
    openInvoice((draft as Invoice).number);
  };
  const doCancel = () => {
    if (!reason.trim()) return;
    confirmStep(() => update((d) => cancel(d, inv.number, reason, todayIso())));
  };
  return (
    <div ref={rootRef} tabIndex={-1} className={`${box} ${inv.paidOn ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-gray-200 dark:border-gray-800"}`}>
      <span className="min-w-0 flex-1 basis-64">
        {inv.paidOn ? fmt(s.paidOn, { date: formatDisplayDate(inv.paidOn, lang) }) : s.issuedNote}
        {inv.corrects && <> · {s.replaces} {link(inv.corrects)}</>}
      </span>
      {inv.paidOn ? (
        <button className={btn2} onClick={() => update((d) => setPaid(d, inv.number, null))}>{s.markUnpaid}</button>
      ) : (
        <button ref={payBtn} className={btn} aria-expanded={step === "pay"} onClick={() => setStep("pay")}>{s.markPaid}</button>
      )}
      <button className={btn2} onClick={correct}>{s.correct}</button>
      <button ref={cancelBtn} className={`${tap} text-sm text-red-700 dark:text-red-400`} aria-expanded={cancelling} onClick={() => setCancelling(true)}>{s.cancel}</button>
      {step === "pay" && !inv.paidOn && (
        <div role="group" aria-labelledby={payLabel} onKeyDown={(e) => onEscape(e, "pay")} className={stepBox}>
          <span id={payLabel}>{fmt(s.payAsk, { n: inv.number, sum: formatTetri(inv.totalTetri) })}</span>
          <span className="w-44"><DatePicker className={input} value={payDate} min={inv.date} max={lastPayDate} onChange={setPayDate} aria-label={s.paidDate} locale={lang} labels={t.datePicker} /></span>
          <button className={btn} autoFocus onClick={() => confirmStep(() => update((d) => setPaid(d, inv.number, payDate)))}>{s.payConfirmButton}</button>
          <button className={btn2} onClick={() => closeStep("pay")}>{t.app.back}</button>
        </div>
      )}
      {cancelling && (
        <div role="group" aria-label={fmt(s.cancelAsk, { n: inv.number, was: formatTetri(inv.totalTetri) })} onKeyDown={(e) => onEscape(e, "cancel")} className="flex basis-full flex-wrap items-end gap-2 border-t border-gray-200 pt-2 dark:border-gray-800">
          <div className="min-w-0 flex-1 basis-56">
            <Field label={fmt(s.cancelAsk, { n: inv.number, was: formatTetri(inv.totalTetri) })}>
              <TextInput className={input} autoFocus value={reason} placeholder={s.reasonPlaceholder} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doCancel()} />
            </Field>
          </div>
          <button className="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40" disabled={!reason.trim()} onClick={doCancel}>{s.cancelConfirmButton}</button>
          <button className={btn2} onClick={() => closeStep("cancel")}>{t.app.back}</button>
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
      <p className="mt-1 text-xs">{t.app.priceChanged.hint}</p>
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
