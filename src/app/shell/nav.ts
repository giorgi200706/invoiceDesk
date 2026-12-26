"use client";

import { useMemo, useSyncExternalStore } from "react";
import { DEMO_QUERY, inDemo } from "../store";

export type Tab = "dashboard" | "new" | "list" | "customers" | "products" | "me";
export const DEFAULT_TAB: Tab = "new";
const TABS: readonly Tab[] = ["dashboard", "new", "list", "customers", "products", "me"];

export type Route = { tab: Tab; invoice: string | null };

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, "");
  if (h.startsWith("invoice/")) {
    let num = h.slice("invoice/".length);
    try {
      num = decodeURIComponent(num);
    } catch {}
    if (num) return { tab: "list", invoice: num };
  }
  const tab = TABS.find((t) => t === h);
  return { tab: tab ?? DEFAULT_TAB, invoice: null };
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const getHash = () => window.location.hash;

/** Current route from the URL hash (back/forward work; server render sees the default). */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash, () => "");
  return useMemo(() => parseHash(hash), [hash]);
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function navigate(hash: string) {
  // full load on purpose: the hash is read once the home page mounts
  // BASE: "/invoiceDesk" on GitHub Pages, "" locally (set in next.config.ts)
  const home = BASE + "/app/";
  if (window.location.pathname.replace(/\/?$/, "/") !== home) window.location.assign(home + (inDemo() ? DEMO_QUERY : "") + hash);
  else if (window.location.hash !== hash) {
    // Not `location.hash = …`: Next doesn't know such history entries, so Back from another page would keep that page on screen.
    window.history.pushState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  window.scrollTo(0, 0); // also for the same address: saving an edited draft goes from the form to its sheet
}

export function go(tab: Tab) {
  navigate("#" + tab);
}

export function openInvoice(number: string) {
  navigate("#invoice/" + encodeURIComponent(number));
}
