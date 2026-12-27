"use client";

import { useSyncExternalStore } from "react";
import { isEmpty, parseStored, restoredCounter } from "@/lib/storedData";
import { syncStep } from "@/lib/syncStep";
import { dropKept, moveGuestKept } from "../invoice/kept";
import { accountId, adoptCopy, type Data, declineGuest, getGuest, inDemo, markSynced, readCopy, removeCopy, removeGuest, subscribe } from "../store";

/**
 * Keeps the signed-in account's local copy and its cloud copy the same (ADR-33). Screens only use the store;
 * this watches it and syncs in the background: after a change, on page load, when the tab is shown, when back online.
 */
export type SyncState = "off" | "loading" | "saved" | "waiting" | "tooBig" | "offer" | "conflict" | "deleted" | "broken";

// shortcut: one Firestore document holds at most 1 MiB (~750 invoices); split invoices into their own documents when someone gets there
const MAX_BYTES = 1_000_000;

let state: SyncState = "off";
let conflict: { uid: string; rev: number; data: Data } | null = null;
const listeners = new Set<() => void>();
function set(s: SyncState) {
  if (s !== "conflict") conflict = null;
  if (s === state) return;
  state = s;
  listeners.forEach((l) => l());
}

const LOCK = "invoice-desk-sync";
let running: Promise<void> | null = null;
let again = false;

/** Syncs now; if a sync is running, one more follows it, so the newest change is always included. */
export function sync(): Promise<void> {
  again = true;
  return (running ??= (async () => {
    try {
      while (again) {
        again = false;
        await navigator.locks.request(LOCK, once); // one tab at a time
      }
    } catch {
      set("waiting"); // offline or refused: the local copy is safe, retried on the next change, focus or connection
    } finally {
      running = null;
    }
  })());
}

async function once() {
  const uid = accountId();
  if (!uid || inDemo()) return set("off");
  if (state === "off") set("loading");
  const { load, save } = await import("./cloud");
  const cloud = await load(uid);
  if (accountId() !== uid) return void (again = true); // signed out or switched meanwhile
  const local = readCopy(uid);
  const guest = getGuest();
  const step = syncStep({
    cloudRev: cloud && cloud.data !== DELETED ? cloud.rev : null,
    localRev: local.rev,
    dirty: local.dirty,
    same: cloud?.data === local.raw,
    empty: !local.data || isEmpty(local.data),
    guestWork: !local.declined && !!guest && !isEmpty(guest.data),
  });
  if (step === "offer" || step === "deleted") return set(step);
  if (step === "push") {
    const raw = local.raw!;
    if (new TextEncoder().encode(raw).length > MAX_BYTES) return set("tooBig");
    const base = cloud?.rev ?? 0;
    if (!(await save(uid, base, raw))) return void (again = true); // another device was faster: look again
    markSynced(uid, base + 1, raw);
    if (readCopy(uid).dirty) again = true; // changed while saving
  } else if (cloud && (step === "pull" || step === "ask")) {
    const data = parseStored(cloud.data);
    if (!data) return set("broken"); // never replaces the local one
    if (step === "ask") {
      conflict = { uid, rev: cloud.rev, data };
      return set("conflict");
    }
    if (!adoptCopy(uid, cloud.data, cloud.rev, false)) return set("broken"); // browser storage full
  }
  set("saved");
}

/** Both copies of a conflict, to download the one that is dropped. */
export const conflictCopies = () => {
  const local = conflict && readCopy(conflict.uid).data;
  return conflict && local ? { local, cloud: conflict.data } : null;
};

/** Ends a conflict. Neither choice rewinds the counter: numbers used on either device are never reused (ADR-8). */
export async function resolveConflict(keep: "local" | "cloud"): Promise<void> {
  const both = conflictCopies();
  if (!conflict || !both || accountId() !== conflict.uid) return sync();
  const counter = restoredCounter(both.local.counter, both.cloud.counter);
  const changed = keep === "local" || counter !== both.cloud.counter;
  if (!adoptCopy(conflict.uid, JSON.stringify({ ...both[keep], counter }), conflict.rev, changed)) throw new Error("browser storage full");
  return sync();
}

/** Moves the work made without signing in to the account's copy in this browser, which stays here until the cloud has it. The signed-out copy goes at once: left behind (lost connection, reload), the next person would be offered it. */
export async function moveGuestWork() {
  const uid = accountId();
  const guest = getGuest();
  if (!uid || !guest) return;
  if (!adoptCopy(uid, guest.raw, 0, true)) throw new Error("browser storage full");
  moveGuestKept(uid);
  removeGuest(guest.raw);
  return sync();
}

export function keepGuestWorkApart() {
  const uid = accountId();
  if (uid) declineGuest(uid);
  return sync();
}

/** What a deleted account holds. The version stays, so other devices notice and an old copy can't pass for a current one. */
const DELETED = "";

/**
 * Deletes the account's work from the cloud and this browser, after saving it with `backup`. Throws = the cloud still has it.
 * False = gone from the cloud, but another tab changed this browser's copy meanwhile: it stays and the user is asked ("deleted").
 */
export async function deleteCloudData(backup: (d: Data) => Promise<void>): Promise<boolean> {
  await sync();
  const uid = accountId();
  if (!uid || (state !== "saved" && state !== "tooBig")) throw new Error("not in step with the cloud");
  const { data, raw, rev } = readCopy(uid);
  if (data) await backup(data);
  const { load, save } = await import("./cloud");
  await navigator.locks.request(LOCK, async () => {
    const cloud = await load(uid);
    if (accountId() !== uid || readCopy(uid).raw !== raw || (cloud?.rev ?? 0) !== rev) throw new Error("changed meanwhile");
    if (cloud && !(await save(uid, rev, DELETED))) throw new Error("changed meanwhile");
    removeCopy(uid, raw); // only what the backup holds
  });
  if (!readCopy(uid).raw) {
    dropKept(uid);
    return true;
  }
  await sync();
  return false;
}

/** The data was deleted on another device: put this device's copy back in the account… */
export async function restoreDeleted() {
  const uid = accountId();
  const raw = uid && readCopy(uid).raw;
  if (raw && !adoptCopy(uid, raw, 0, true)) throw new Error("browser storage full");
  return sync();
}

/** …or remove it here too, after saving it with `backup`. */
export async function dropDeleted(backup: (d: Data) => Promise<void>) {
  const uid = accountId();
  if (!uid) return;
  const { data, raw } = readCopy(uid);
  if (!data) throw new Error("no readable copy"); // can't be backed up, so it stays
  await backup(data);
  if (!removeCopy(uid, raw)) throw new Error("changed meanwhile"); // not in the backup: try again
  dropKept(uid);
}

let started = false;
/** Called when the account is known (signed in, out or switched). */
export function startSync() {
  if (!started) {
    started = true;
    let timer: ReturnType<typeof setTimeout>;
    subscribe(() => {
      const uid = accountId();
      if (!uid || inDemo()) return;
      const { dirty, rev } = readCopy(uid);
      if (!dirty) {
        if (rev && state === "waiting") set("saved"); // nothing unsent: another tab saved what this one couldn't
        return;
      }
      if (state === "saved") set("loading");
      clearTimeout(timer);
      timer = setTimeout(sync, 1000); // several quick changes = one save
    });
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") sync();
    });
  }
  return sync();
}

export const useSync = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => "off" as SyncState,
  );
