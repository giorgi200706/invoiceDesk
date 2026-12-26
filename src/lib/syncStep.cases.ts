/** Shared cases for syncStep.ts (Vitest and /tests). */
import { syncStep, type SyncFacts, type SyncStep } from "./syncStep";

const base: SyncFacts = { cloudRev: 3, localRev: 3, dirty: false, same: false, empty: false, guestWork: false };

/** [what happened, facts that differ from "in step at version 3", expected] */
export const SYNC_CASES: ReadonlyArray<readonly [string, Partial<SyncFacts>, SyncStep]> = [
  ["nothing changed", { same: true }, "none"],
  ["changed here", { dirty: true }, "push"],
  ["changed on another device", { cloudRev: 4 }, "pull"],
  ["changed on both", { cloudRev: 4, dirty: true }, "ask"],
  ["saved, but the answer got lost", { cloudRev: 4, dirty: true, same: true }, "pull"],
  ["changed and changed back", { dirty: true, same: true }, "pull"],
  ["new device", { localRev: 0, empty: true }, "pull"],
  ["new device, signed-out work here: the account wins, no offer", { localRev: 0, empty: true, guestWork: true }, "pull"],
  ["new account, nothing anywhere", { cloudRev: null, localRev: 0, empty: true }, "none"],
  ["new account, signed-out work here", { cloudRev: null, localRev: 0, empty: true, guestWork: true }, "offer"],
  ["new account, first work", { cloudRev: null, localRev: 0, dirty: true }, "push"],
  ["account data deleted on another device: never sent back unasked", { cloudRev: null }, "deleted"],
  ["account data deleted elsewhere, changed here", { cloudRev: null, dirty: true }, "deleted"],
  ["everything deleted here: that is a change too", { dirty: true, empty: true }, "push"],
];

export const syncCaseResult = (name: string) => syncStep({ ...base, ...SYNC_CASES.find((c) => c[0] === name)![1] });
