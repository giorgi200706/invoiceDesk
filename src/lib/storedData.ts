/**
 * Reading what the app itself saved in localStorage (ADR-7). The stored shape is the backup shape, so the
 * backup parser does the checking: anything it refuses is "damaged" and never reaches the UI.
 */
import type { Data } from "../app/store";
import { BACKUP_APP, BACKUP_VERSION, parseBackup } from "./backup";

/** Valid data, or null if the text is not JSON or has the wrong shape (e.g. `{"invoices":"x"}`). Missing keys are fine. */
export function parseStored(raw: string): Data | null {
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof d !== "object" || d === null || Array.isArray(d)) return null;
  const empty = { seller: null, customers: [], products: [], invoices: [], counter: 0 };
  const r = parseBackup(JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: "", data: { ...empty, ...d } }));
  return "error" in r ? null : r.data;
}

export const isEmpty = (d: Data) => !d.seller && !d.customers.length && !d.products.length && !d.invoices.length;

/** Restoring a file must never lower the invoice counter, or numbers already issued would repeat (ADR-8). */
export const restoredCounter = (current: number, fromFile: number) => Math.max(current, fromFile);
