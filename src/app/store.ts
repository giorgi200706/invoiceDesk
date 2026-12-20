"use client";

import { useSyncExternalStore } from "react";
import { generateDemoData } from "@/lib/demoData";

/** All app data lives in the browser (localStorage). See ADR-7. */

export type PartyKind = "company" | "person";

export type Party = {
  id: string;
  kind: PartyKind;
  name: string; // company name or legal full name
  code: string; // tax ID (company) or personal number (person)
  address: string;
  phone: string;
  email: string;
  iban: string; // seller's bank account, printed so the client can pay
  vatPayer?: boolean; // seller only: registered for VAT, invoices get VAT 18% (ADR-27)
  logo?: string; // seller only: small PNG/JPEG data URL printed on the invoice; not copied into invoices (lib/logo.ts)
  createdAt?: string; // YYYY-MM-DD first saved; missing on data saved before this field existed
};

export type Product = { id: string; name: string; unit: string; price: string; createdAt?: string };

export type Line = { name: string; unit: string; qty: string; price: string };

export type Invoice = {
  number: string;
  date: string; // YYYY-MM-DD
  seller: Party;
  buyer: Party;
  lines: Line[];
  totalTetri: number; // amount to pay, after discount
  discountPct?: number; // 0–100, up to 2 decimals (shown only; totalTetri is exact); missing on invoices saved before discounts existed
  subtotalTetri?: number; // sum of lines before discount
  vatTetri?: number; // VAT 18% in this invoice; missing = no VAT (seller not a VAT payer) (ADR-27)
  vatIncluded?: boolean; // true: prices include VAT, totalTetri already has it; false: VAT was added on top of the discounted sum
  note: string;
  status?: "draft"; // missing = issued (ADR-23)
  cancelledOn?: string; // YYYY-MM-DD it was cancelled; it then counts as 0 (ADR-23)
  cancelReason?: string; // why, printed on the invoice
  corrects?: string; // set on an invoice made by "Correct": the cancelled invoice it replaces
  paidOn?: string; // YYYY-MM-DD the client paid; missing = not paid (ADR-24)
};

export type Data = {
  seller: Party | null;
  customers: Party[];
  products: Product[];
  invoices: Invoice[];
  counter: number; // last used invoice counter, never decreases
};

const KEY = "invoice-generator:v1";
const EMPTY: Data = { seller: null, customers: [], products: [], invoices: [], counter: 0 };

let cacheRaw: string | null = null;
let cache: Data = EMPTY;
const listeners = new Set<() => void>();

/** Demo mode = `?demo=1` in this tab's URL. Demo data lives only in memory: never saved, never seen by other tabs. */
const isDemo = () => new URLSearchParams(window.location.search).get("demo") === "1";
let demoData: Data | null = null;

function read(): Data {
  if (isDemo()) return (demoData ??= generateDemoData(todayIso()));
  const raw = localStorage.getItem(KEY);
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    try {
      cache = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
    } catch {
      cache = EMPTY;
    }
  }
  return cache;
}

/**
 * Keeps each item's createdAt across edits and stamps today on items that are new.
 * Customers match by ID code, products by name (same keys the app de-duplicates by).
 */
function stampCreated<T extends { createdAt?: string }>(next: T[], prev: T[], key: (x: T) => string): T[] {
  const before = new Map(prev.map((x) => [key(x), x]));
  return next.map((x) => {
    if (x.createdAt) return x;
    const old = before.get(key(x));
    if (old) return old.createdAt ? { ...x, createdAt: old.createdAt } : x; // pre-existing, date unknown
    return { ...x, createdAt: todayIso() };
  });
}

export function update(fn: (d: Data) => Data) {
  const prev = read();
  const next = fn(prev);
  next.customers = stampCreated(next.customers, prev.customers, (c) => c.code);
  next.products = stampCreated(next.products, prev.products, (p) => p.name);
  save(next);
}

function save(next: Data) {
  if (isDemo()) demoData = next;
  else localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

/**
 * Restore from a backup (ADR-25/26): replaces everything, as is (no createdAt stamping). Demo mode: memory only.
 * A file saved in demo mode keeps the demo seller id, which syncDemoFromUrl deletes as leftover demo data on the
 * next load; restoring means the user wants it as their own data, so it gets a normal id.
 */
export const replaceAll = (data: Data) =>
  save(data.seller?.id === "demo-seller" ? { ...data, seller: { ...data.seller, id: newId() } } : data);

const BACKUP_KEY = "kvitari-last-backup";
/** YYYY-MM-DD of the last JSON backup download in this browser, null = never. */
export const lastBackup = () => localStorage.getItem(BACKUP_KEY);
/** lastBackup() as React state, so the banner and "Last backup" update right after a download. */
export const useLastBackup = () => useSyncExternalStore(subscribe, lastBackup, () => null);
export function markBackedUp() {
  localStorage.setItem(BACKUP_KEY, todayIso());
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l); // other tabs
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

/** null during server render, data once in the browser. */
export function useData(): Data | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export const newId = () => crypto.randomUUID();

export const emptyParty = (kind: PartyKind = "company"): Party => ({
  id: newId(), kind, name: "", code: "", address: "", phone: "", email: "", iban: "",
});

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Opens the demo (⌘K "demo data"): same page with `?demo=1`; the user's saved data is not touched. */
export function openDemo() {
  const url = new URL(window.location.href);
  url.searchParams.set("demo", "1");
  url.hash = "dashboard";
  window.location.assign(url);
}

/**
 * Called once on app entry. Removes demo data that older versions saved into the
 * user's storage (they overwrote it, or kept a backup aside), so demo data never
 * shows outside demo mode. Returns true if this tab is in demo mode.
 */
export function syncDemoFromUrl(): boolean {
  const backup = localStorage.getItem(KEY + ":before-demo");
  if (backup !== null) {
    if (backup) localStorage.setItem(KEY, backup);
    else localStorage.removeItem(KEY);
    localStorage.removeItem(KEY + ":before-demo");
  }
  try {
    if (JSON.parse(localStorage.getItem(KEY) ?? "null")?.seller?.id === "demo-seller") localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
  return isDemo();
}
