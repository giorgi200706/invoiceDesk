"use client";

import { useSyncExternalStore } from "react";
import { accountId, forgetCopy, setAccountId } from "../store";
import { startSync, sync } from "./sync";

export type Account = { uid: string; name: string; email: string; hasPassword: boolean };

let account: Account | null = null;
const listeners = new Set<() => void>();
let loading: Promise<typeof import("./firebaseAuth")> | null = null;

function setAccount(a: Account | null) {
  account = a;
  setAccountId(a && a.uid);
  listeners.forEach((l) => l());
  startSync();
}

/** Downloads Firebase once; a failed download (offline) can be tried again. */
export function loadAuth() {
  return (loading ??= import("./firebaseAuth")
    .then((m) => {
      m.watch(setAccount);
      return m;
    })
    .catch((e) => {
      loading = null;
      throw e;
    }));
}

/** Page load: brings back an earlier sign-in, does nothing for everyone else. */
export function resumeAccount() {
  if (accountId()) loadAuth().catch(() => {}); // offline: the local copy still works
}

/** Sends the last changes, signs out, then removes this account's copy from the browser if the cloud has it all. */
export async function signOut() {
  const uid = accountId();
  await sync();
  await (await loadAuth()).signOut();
  setAccount(null); // Firebase tells us too, but maybe a moment later
  if (uid) forgetCopy(uid);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export const useAccount = () => useSyncExternalStore(subscribe, () => account, () => null);
