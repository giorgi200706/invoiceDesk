"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { sanitizeAmountInput } from "@/lib/amountToGeorgianWords";
import { DISCOUNTS, discountFromTotal, discountTetri, formatPct, formatTetri, invoiceNumber, lineIssue, lineTotalTetri, overLimit, parseDiscountPct, priceToTetri, tetriToAmountString, VAT_PCT, vatTetri } from "@/lib/invoice";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextArea, TextInput } from "../GeorgianMode";
import { withoutLogo } from "@/lib/logo";
import { MAX_INVOICE_LINES } from "@/lib/invoiceLayout";
import { codesOfOthers, rememberCustomer } from "@/lib/customers";
import { beforeVatTetri, counterOf, editDraft } from "@/lib/invoiceStatus";
import { Combobox } from "../Combobox";
import { DatePicker } from "../DatePicker";
import { NOTE_LINES, NOTE_TEXT } from "../InvoiceView";
import { go } from "../shell/nav";
import { NumberInput } from "../NumberInput";
import { type Data, type Invoice, type Line, type Party, type Product, emptyParty, newId, todayIso, update } from "../store";
import { formKey, keep, loadKept } from "./kept";
import { input, btn, btn2 } from "./ui";
import { MAX_LEN } from "@/lib/validate";
import { Field, PartyFields, cleanParty, partyOk, partyTyped } from "./Me";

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
      <button className="inline-flex min-h-6 items-center self-start text-sm text-blue-700 hover:underline disabled:opacity-40 dark:text-blue-400" disabled={full} title={t.app.invoice.newProductHint} onClick={() => setOpen(true)}>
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
          <TextInput className={input} autoFocus maxLength={MAX_LEN.productName} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={exists} />
        </Field>
        <Field label={t.app.products.unit}><TextInput className={input} maxLength={MAX_LEN.unit} value={unit} onChange={(e) => setUnit(e.target.value)} /></Field>
        <Field label={t.app.products.price}><NumberInput className={input} value={price} onChange={(e) => setPrice(sanitizeAmountInput(e.target.value))} onKeyDown={(e) => e.key === "Enter" && add()} /></Field>
        <button className={btn} disabled={!ok} onClick={add}>{t.app.products.add}</button>
        <button className={btn2} onClick={() => setOpen(false)}>{t.app.cancel}</button>
      </div>
    </div>
  );
}

/** One option of a radio group. A real radio over the whole pill: the browser gives arrow keys and one Tab stop per group. */
function Pill({ name, checked, onPick, children }: { name: string; checked: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <label
      className={`relative rounded-full border px-3 py-1 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 ${
        checked ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onPick} className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none" />
      {children}
    </label>
  );
}

/** Warns when the printed sheet would cut the note: lays it out unseen, exactly as printed, and counts the lines. */
function NoteWarning({ note }: { note: string }) {
  const { t } = useT();
  const ref = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setCut(Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)) > NOTE_LINES));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <div aria-hidden="true" className="invisible relative h-0 overflow-hidden">
        <p ref={ref} lang="ka" className={`absolute w-[186mm] ${NOTE_TEXT}`}>{note}</p>
      </div>
      <p role="status" className="-mt-4 text-sm text-amber-700 empty:hidden dark:text-amber-400">{cut && t.app.invoice.noteCut}</p>
    </>
  );
}

/** The invoice form as typed. It lives in sessionStorage until saved, so leaving the page loses nothing (ADR-24; a draft's edits: ADR-37). */
type FormState = {
  date: string; buyer: Party; base: Party; // the buyer before typing (lib/customers.ts)
  lines: Line[]; note: string;
  discMode: "pct" | "total"; pctText: string; totalText: string;
  vatIncluded: boolean; // VAT payers only (ADR-27): prices include VAT (default) or VAT goes on top
  corrects?: string; // the cancelled invoice this one replaces ("Correct" saves its draft itself, see invoiceStatus.correct)
};
const blankForm = (): FormState => ({
  date: todayIso(), buyer: emptyParty(), base: emptyParty(), lines: [blankLine()], note: "", discMode: "pct", pctText: "", totalText: "", vatIncluded: true,
});
/** With `products`, lines get today's prices: they may have changed while the form was closed. */
function loadForm(products?: Product[]): FormState {
  try {
    const raw = sessionStorage.getItem(formKey());
    const f: FormState = raw ? { ...blankForm(), ...JSON.parse(raw) } : blankForm();
    return products ? { ...f, lines: f.lines.map((l) => lineFromProducts(l, products)) } : f;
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
const sameContent = (inv: Invoice) => ({ buyer: { ...inv.buyer }, base: inv.buyer, lines: inv.lines.map((l) => ({ ...l })), note: inv.note, vatIncluded: inv.vatIncluded ?? true, ...discountOf(inv) });

const isTouched = (f: Pick<FormState, "corrects" | "note" | "buyer" | "lines">) => !!f.corrects || !!f.note || partyTyped(f.buyer) || f.lines.some((l) => l.name);
/** A new invoice is half filled in: "Copy as new" would replace it. */
export const formTouched = () => isTouched(loadForm());

/** Edits of a draft that were typed but not saved. They belong to the draft as it was saved then. */
const loadEdits = (inv: Invoice) => loadKept<FormState>("draft:" + inv.number, JSON.stringify(inv));
export const hasKeptEdits = (inv: Invoice) => loadEdits(inv) !== null;
const savedForm = (inv: Invoice): FormState => ({ date: inv.date, corrects: inv.corrects, ...sameContent(inv) });

/** "Copy as new": today's date and today's prices. */
export function startCopy(inv: Invoice, products: Product[]) {
  saveForm({
    ...blankForm(), buyer: { ...inv.buyer }, base: inv.buyer, note: inv.note,
    lines: inv.lines.slice(0, MAX_INVOICE_LINES).map((l) => lineFromProducts(l, products)),
    pctText: inv.discountPct ? formatPct(inv.discountPct) : "",
    vatIncluded: inv.vatIncluded ?? true,
  });
  go("new");
}

/**
 * New invoice (kept while typing, see FormState), or (`editing`) a draft opened again:
 * then its date, line prices and exact total stay as saved.
 */
export function NewInvoice({ data, editing, onSaved, onCancel, goMe }: {
  data: Data; editing?: Invoice; onSaved: (inv: Invoice) => void; onCancel?: () => void; goMe: () => void;
}) {
  const { t, lang } = useT();
  const [init] = useState<FormState>(() => (editing ? { ...savedForm(editing), ...loadEdits(editing) } : loadForm(data.products)));
  const [date, setDate] = useState(init.date);
  const [buyer, setBuyer] = useState<Party>(init.buyer);
  const [base, setBase] = useState<Party>(init.base);
  const startBuyer = (p: Party) => { setBuyer({ ...p }); setBase(p); };
  const [lines, setLines] = useState<Line[]>(init.lines);
  const [note, setNote] = useState(init.note);
  // Discount: a percent (quick buttons or typed), or the agreed total, which then gives the percent.
  const [discMode, setDiscMode] = useState<"pct" | "total">(init.discMode);
  const [pctText, setPctText] = useState(init.pctText);
  const [totalText, setTotalText] = useState(init.totalText);
  const [vatIncluded, setVatIncluded] = useState(init.vatIncluded);
  const [corrects, setCorrects] = useState(init.corrects);
  const [tried, setTried] = useState(false);
  // A failed save moves focus to the first red field, or to the summary when no field is to blame.
  const [failed, setFailed] = useState(0);
  const formRef = useRef<HTMLElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!failed) return;
    (formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? summaryRef.current)?.focus();
  }, [failed]);
  useEffect(() => {
    const form: FormState = { date, buyer, base, lines, note, discMode, pctText, totalText, vatIncluded, corrects };
    if (!editing) return saveForm(form);
    const before = savedForm(editing);
    const changed = (Object.keys(form) as (keyof FormState)[]).some((k) => JSON.stringify(form[k]) !== JSON.stringify(before[k]));
    keep("draft:" + editing.number, changed ? form : null, JSON.stringify(editing));
  }, [editing, date, buyer, base, lines, note, discMode, pctText, totalText, vatIncluded, corrects]);
  const startOver = () => {
    if (!confirm(t.app.confirmDiscard)) return;
    const b = blankForm();
    setDate(b.date); startBuyer(b.buyer); setLines(b.lines); setNote(b.note);
    setDiscMode(b.discMode); setPctText(b.pctText); setTotalText(b.totalText); setVatIncluded(b.vatIncluded); setCorrects(undefined); setTried(false);
  };
  const touched = isTouched({ corrects, note, buyer, lines });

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
  if (!discountError && subtotal > 0 && discount === subtotal) discountError = t.app.invoice.totalZero;
  // VAT after the discount (ADR-27); an agreed total is before any VAT added on top.
  const net = subtotal - discount;
  const vatOn = !!data.seller.vatPayer;
  const vat = vatOn ? vatTetri(net, vatIncluded) : 0;
  const total = vatIncluded ? net : net + vat;
  // A saved draft keeps a line whose product was deleted since: it has its own unit and price.
  const productOf = (l: Line): Product | null =>
    data.products.find((p) => p.name === l.name) ??
    (l.name && editing?.lines.some((x) => x.name === l.name) ? { id: "deleted", name: l.name, unit: l.unit, price: l.price } : null);
  // Why the form can't be saved (shown live for amounts, in the summary after a save attempt).
  const issues = lines.map((l) => lineIssue(l.qty, l.price));
  const lineMsg = (i: number) =>
    issues[i] === "zero" ? fmt(t.app.invoice.lineZero, { n: i + 1 }) : issues[i] === "max" ? fmt(t.app.invoice.lineTooBig, { n: i + 1 }) : "";
  const totalMsg = !issues.includes("max") && overLimit(subtotal, total) ? t.app.invoice.totalTooBig : "";
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const takenCodes = codesOfOthers(data.customers, buyer);
  const problems = [
    !partyOk(buyer, false, takenCodes) && t.app.fixFields,
    !dateOk && t.app.invoice.dateRequired,
    lines.some((l, i) => !productOf(l) || issues[i] === "qty" || issues[i] === "price") && t.app.invoice.pickAllLines,
    ...lines.map((_, i) => lineMsg(i)),
    discountError,
    totalMsg,
  ].filter(Boolean) as string[];
  const ok = problems.length === 0;
  const nextNumber = invoiceNumber(dateOk ? date : todayIso(), editing ? counterOf(editing.number) : data.counter + 1);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const pickedCustomer = data.customers.find((c) => c.id === buyer.id) ?? null;

  const pickProduct = (i: number, p: Product | null) =>
    setLine(i, p ? { name: p.name, unit: p.unit, price: p.price } : { name: "", unit: "", price: "" });

  const save = () => {
    setTried(true);
    if (!ok) return setFailed((n) => n + 1);
    let saved = null as Invoice | null;
    const stored = update((d) => {
      // Remember the customer (by ID code) so it is never typed twice. Products are only
      // picked from the list, so the list itself doesn't change here.
      const { buyer: buyerClean, customers } = rememberCustomer(d.customers, cleanParty(buyer), cleanParty(base), newId);
      const fields = {
        date,
        seller: withoutLogo(d.seller!),
        buyer: buyerClean,
        lines: lines.map((l) => ({ ...l, name: l.name.trim() })),
        totalTetri: total,
        subtotalTetri: subtotal,
        discountPct,
        ...(vatOn ? { vatTetri: vat, vatIncluded } : {}),
        note,
        ...(corrects ? { corrects } : {}),
      };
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
    if (!saved || !stored) return; // storage full: stay on the form, nothing was saved
    if (editing) keep("draft:" + editing.number, null);
    else sessionStorage.removeItem(formKey());
    onSaved(saved);
  };

  return (
    <section ref={formRef} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <Field label={t.app.invoice.date}>
          <DatePicker className={input} value={date} onChange={setDate} aria-label={t.app.invoice.date} locale={lang} labels={t.datePicker} />
        </Field>
        <div className="text-sm">{t.app.invoice.number}: <b>{nextNumber}</b></div>
        {!editing && touched && <button className="ml-auto inline-flex min-h-6 items-center text-sm text-slate-600 dark:text-slate-300 hover:underline" onClick={startOver}>{t.app.invoice.startOver}</button>}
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
                onSelect={(c) => startBuyer(c ?? emptyParty())}
                placeholder={t.app.invoice.searchCustomer}
                aria-label={t.app.invoice.searchCustomerAria}
                emptyText={t.combobox.empty}
                clearLabel={t.combobox.clear}
                className={input}
              />
            </div>
          )}
          <button className={btn2} title={t.app.invoice.newCustomerHint} onClick={() => startBuyer(emptyParty())}>{t.app.invoice.newCustomer}</button>
        </div>
        <PartyFields p={buyer} set={setBuyer} showAll={tried} takenCodes={takenCodes} />
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t.app.invoice.items}</h2>
        {data.products.length === 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-700 dark:bg-amber-950/40">
            {t.app.invoice.noProducts}
            <button className={btn2} onClick={() => go("products")}>{t.app.invoice.addProducts}</button>
          </div>
        )}
        <div className="hidden grid-cols-[1fr_4rem_5rem_6rem_6rem_2rem] gap-2 text-xs text-slate-600 dark:text-slate-300 sm:grid">
          <span>{t.app.invoice.colName}</span><span>{t.app.invoice.colUnit}</span><span>{t.app.invoice.colQty}</span><span className="text-right">{t.app.invoice.colPrice}</span><span className="text-right">{t.app.invoice.colTotal}</span><span />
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
            {/* Unit and price come from the product list and can't be typed here */}
            <span className="truncate text-sm text-slate-600 dark:text-slate-300">{l.unit || "—"}</span>
            <NumberInput
              className={`${input} ${lineMsg(i) || (tried && issues[i] === "qty") ? "border-red-500 dark:border-red-500" : ""}`}
              decimals={3}
              value={l.qty}
              onChange={(e) => setLine(i, { qty: sanitizeAmountInput(e.target.value) })}
              aria-label={fmt(t.app.invoice.qtyAria, { n: i + 1 })}
              aria-invalid={lineMsg(i) !== "" || (tried && issues[i] === "qty")}
              aria-describedby={lineMsg(i) ? `line-issue-${i}` : undefined}
            />
            <span className="truncate text-right text-sm text-slate-600 dark:text-slate-300"><span className="sm:hidden" aria-hidden="true">× </span>{l.price ? formatTetri(priceToTetri(l.price) ?? 0) : "—"}</span>
            <span className="col-span-2 truncate text-right text-sm sm:col-span-1"><span className="sm:hidden" aria-hidden="true">= </span>{totals[i] === null ? "—" : formatTetri(totals[i]!)}</span>
            {/* Last in the DOM, so Tab goes product → quantity → delete; on phones it sits top right (explicit grid cell) */}
            <button type="button" aria-label={fmt(t.app.invoice.deleteLineAria, { n: i + 1 })} className="col-start-5 row-start-1 min-w-6 justify-self-end text-slate-600 hover:text-red-700 dark:text-slate-300 dark:hover:text-red-400 sm:col-start-auto sm:row-start-auto sm:justify-self-auto" onClick={() => setLines((ls) => ls.length > 1 ? ls.filter((_, j) => j !== i) : [blankLine()])}>✕</button>
            {lineMsg(i) && <p id={`line-issue-${i}`} className="col-span-full text-sm text-red-700 dark:text-red-400">{lineMsg(i)}</p>}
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
          <span className="text-xs text-slate-600 dark:text-slate-400">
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
              {DISCOUNTS.map((p) => (
                <Pill
                  key={p}
                  name="discount"
                  checked={discMode === "pct" && (pctText.trim() ? parseDiscountPct(pctText) : 0) === p}
                  onPick={() => {
                    setDiscMode("pct");
                    setPctText(p ? String(p) : "");
                  }}
                >
                  {p === 0 ? t.app.invoice.discountNone : `${p}%`}
                </Pill>
              ))}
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
              <span className="text-sm text-red-700 dark:text-red-400">{discountError}</span>
            )}
            {vatOn && (
              <div className="mt-2 flex flex-col gap-1.5">
                <span id="vat-label" className="text-xs text-slate-600 dark:text-slate-300">{fmt(t.app.invoice.vat, { pct: VAT_PCT })}</span>
                <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-labelledby="vat-label">
                  {([true, false] as const).map((inc) => (
                    <Pill key={String(inc)} name="vat" checked={vatIncluded === inc} onPick={() => setVatIncluded(inc)}>
                      {inc ? t.app.invoice.vatIncluded : t.app.invoice.vatOnTop}
                    </Pill>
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
                <dd className="text-emerald-700 dark:text-emerald-400">−{formatTetri(discount)} ₾</dd>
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
        {totalMsg && <p className="text-right text-sm text-red-700 dark:text-red-400">{totalMsg}</p>}
      </div>

      <Field label={t.app.invoice.note}>
        <TextArea className={input} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <NoteWarning note={note} />

      <div className="flex items-center gap-3">
        <button className={btn} onClick={save}>{editing ? t.app.status.saveDraft : t.app.invoice.saveAndView}</button>
        {onCancel && <button className={btn2} onClick={() => { if (editing) keep("draft:" + editing.number, null); onCancel(); }}>{t.app.cancel}</button>}
      </div>
      {tried && !ok && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="text-sm text-red-700 dark:text-red-400">
          {problems.map((m) => <p key={m}>{m}</p>)}
        </div>
      )}
    </section>
  );
}
