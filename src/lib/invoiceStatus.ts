import type { Data, Invoice } from "../app/store";
import { invoiceNumber } from "./invoice";
import { withoutLogo } from "./logo";

/**
 * Invoice life cycle (ADR-23). A new invoice is a draft: it can be edited or deleted.
 * "Issue" locks it. An issued invoice is never edited or deleted: it is cancelled. It then
 * stays in the list with its number, old amount and a reason, and counts as 0. No number is reused.
 * An issued invoice that is not cancelled is either paid or waiting for payment (ADR-24).
 */

/** The running counter N in YYYYMMDD-N. */
export const counterOf = (number: string) => Number(number.split("-")[1]) || 0;

export const isDraft = (i: Invoice) => i.status === "draft";

/** Counts as earned money: issued and not cancelled. */
export const isSale = (i: Invoice) => !isDraft(i) && !i.cancelledOn;

export type Status = "draft" | "unpaid" | "paid" | "cancelled";

export function statusOf(i: Invoice): Status {
  if (isDraft(i)) return "draft";
  if (i.cancelledOn) return "cancelled";
  return i.paidOn ? "paid" : "unpaid";
}

/** Money still to come in: issued, not cancelled, not paid. */
export const waitingTetri = (invoices: readonly Invoice[]) =>
  invoices.reduce((s, i) => s + (statusOf(i) === "unpaid" ? i.totalTetri : 0), 0);

/** Paid on `date` (never before the invoice date); `null` marks it unpaid again (a click by mistake). */
export function setPaid(d: Data, number: string, date: string | null): Data {
  const inv = find(d, number);
  if (!isSale(inv)) throw new RangeError(`Invoice ${number} is not an issued, open invoice`);
  const paidOn = date === null ? undefined : date > inv.date ? date : inv.date;
  return { ...d, invoices: d.invoices.map((i) => (i.number === number ? { ...i, paidOn } : i)) };
}

/** Amount after discount, before VAT added on top (ADR-27). Same as totalTetri when there is no VAT or prices include it. */
export const beforeVatTetri = (i: Invoice) => i.totalTetri - (i.vatIncluded === false ? (i.vatTetri ?? 0) : 0);

/** What the invoice is worth now: 0 once cancelled (its old amount stays in totalTetri). */
export const amountNow = (i: Invoice) => (i.cancelledOn ? 0 : i.totalTetri);

function find(d: Data, number: string): Invoice {
  const inv = d.invoices.find((i) => i.number === number);
  if (!inv) throw new RangeError(`No invoice ${number}`);
  return inv;
}

function mustBeDraft(d: Data, number: string): Invoice {
  const inv = find(d, number);
  if (!isDraft(inv)) throw new RangeError(`Invoice ${number} is issued; cancel it instead`);
  return inv;
}

export function issue(d: Data, number: string): Data {
  mustBeDraft(d, number);
  return { ...d, invoices: d.invoices.map((i) => (i.number === number ? { ...i, status: undefined } : i)) };
}

/** Replaces a draft. The counter stays; the date part of the number follows the new date. */
export function editDraft(d: Data, number: string, next: Omit<Invoice, "number" | "status">): { data: Data; inv: Invoice } {
  mustBeDraft(d, number);
  const inv: Invoice = { ...next, number: invoiceNumber(next.date, counterOf(number)), status: "draft" };
  return { data: { ...d, invoices: d.invoices.map((i) => (i.number === number ? inv : i)) }, inv };
}

/** Deleting the newest draft frees its number again, so the sequence keeps no gap. */
export function deleteDraft(d: Data, number: string): Data {
  mustBeDraft(d, number);
  const counter = counterOf(number) === d.counter ? d.counter - 1 : d.counter;
  return { ...d, counter, invoices: d.invoices.filter((i) => i.number !== number) };
}

/** Cancels an issued invoice, with a reason; dated today (never before the invoice). */
export function cancel(d: Data, number: string, reason: string, today: string): Data {
  const inv = find(d, number);
  if (isDraft(inv)) throw new RangeError(`Invoice ${number} is a draft; delete or edit it instead`);
  if (inv.cancelledOn) throw new RangeError(`Invoice ${number} is already cancelled`);
  const why = reason.trim();
  if (!why) throw new RangeError("A cancel needs a reason");
  const cancelledOn = today > inv.date ? today : inv.date;
  return { ...d, invoices: d.invoices.map((i) => (i.number === number ? { ...i, cancelledOn, cancelReason: why } : i)) };
}

/**
 * "Correct" (ADR-24) in one step, so nothing is lost if the tab closes: cancels the issued invoice
 * and saves a draft with the same content, dated today, with a new number and `corrects` set.
 */
export function correct(d: Data, number: string, reason: string, today: string): { data: Data; draft: Invoice } {
  const old = find(d, number);
  const cancelled = cancel(d, number, reason, today);
  const counter = d.counter + 1;
  const draft: Invoice = {
    ...old, paidOn: undefined, date: today, number: invoiceNumber(today, counter), status: "draft", corrects: number,
    seller: d.seller ? withoutLogo(d.seller) : old.seller,
  };
  return { data: { ...cancelled, counter, invoices: [draft, ...cancelled.invoices] }, draft };
}
