import { accountId, inDemo } from "../store";

/**
 * Work typed but not saved yet (draft edits, My details, a customer), kept in this tab so leaving the screen loses
 * nothing (ADR-37). `base` = the saved record it started from: if that has changed since, what was kept no longer applies.
 */
const key = (name: string) => `invoice-desk:kept:${inDemo() ? "demo" : accountId() ?? ""}:${name}`;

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
