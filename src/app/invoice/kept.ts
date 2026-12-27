import { accountId, inDemo } from "../store";

/**
 * Work typed but not saved yet (draft edits, My details, a customer), kept in this tab so leaving the screen loses
 * nothing (ADR-37). `base` = the saved record it started from: if that has changed since, what was kept no longer applies.
 */
const owner = () => (inDemo() ? "demo" : accountId() ?? "");
const KEPT = "invoice-desk:kept:";
const FORM = "invoice-desk:form";
const key = (name: string) => `${KEPT}${owner()}:${name}`;
/** The new-invoice form: per account too, so the next person at this computer never sees it. */
export const formKey = () => FORM + (owner() && `:${owner()}`);

/**
 * What was typed signed out goes along when that work is moved to the account. Only a customer can be half typed in the
 * account by then (it is still empty; a new invoice needs My details first): that one stays, the signed-out one too.
 */
export function moveGuestKept(uid: string) {
  try {
    for (const k of Object.keys(sessionStorage)) {
      const to = k === FORM ? `${FORM}:${uid}` : k.startsWith(`${KEPT}:`) ? k.replace(KEPT, KEPT + uid) : null;
      if (!to || (k === `${KEPT}:customer` && sessionStorage.getItem(to) !== null)) continue;
      const v = sessionStorage.getItem(k)!;
      sessionStorage.removeItem(k); // first, so a nearly full storage has room for it
      try {
        sessionStorage.setItem(to, v);
      } catch {
        sessionStorage.setItem(k, v);
      }
    }
  } catch {} // blocked: nothing was kept
}

/** The account's data was deleted: what was typed goes too. */
export function dropKept(uid: string) {
  try {
    for (const k of Object.keys(sessionStorage)) if (k === `${FORM}:${uid}` || k.startsWith(`${KEPT}${uid}:`)) sessionStorage.removeItem(k);
  } catch {}
}

export function loadKept<T>(name: string, base = ""): T | null {
  try {
    const k = JSON.parse(sessionStorage.getItem(key(name)) ?? "null");
    return k?.base === base ? k.value : null;
  } catch {
    return null;
  }
}

/** null = saved or discarded. */
export function keep(name: string, value: unknown, base = "") {
  try {
    if (value === null) sessionStorage.removeItem(key(name));
    else sessionStorage.setItem(key(name), JSON.stringify({ base, value }));
  } catch {} // blocked or full: it still lives on the open screen
}
