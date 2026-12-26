/**
 * What cloud sync does next (ADR-33). Each save raises the cloud version ("rev") by one; this device remembers the
 * version its copy came from, so a different cloud version means another device saved in between.
 */
export type SyncFacts = {
  cloudRev: number | null; // null = nothing saved in this account yet, or its data was deleted
  localRev: number; // cloud version this device's copy is based on, 0 = never synced
  dirty: boolean; // changed here since then
  same: boolean; // this copy and the cloud's are identical
  empty: boolean; // nothing in this copy
  guestWork: boolean; // this browser has work made without signing in, not declined yet
};

/** push = send this copy, pull = take the cloud's, ask = both changed, the user picks, offer = move the signed-out work here?, deleted = the account's data was deleted elsewhere, the user picks what happens to this copy */
export type SyncStep = "none" | "push" | "pull" | "ask" | "offer" | "deleted";

export function syncStep(f: SyncFacts): SyncStep {
  if (f.cloudRev === null) return f.empty ? (f.guestWork ? "offer" : "none") : f.localRev ? "deleted" : "push";
  if (f.same) return f.cloudRev === f.localRev && !f.dirty ? "none" : "pull"; // e.g. saved, but the answer got lost: only note the version
  if (f.cloudRev === f.localRev) return f.dirty ? "push" : "pull";
  return f.dirty ? "ask" : "pull";
}
