// Firestore calls, loaded with import() only when signed in. "lite": plain requests, no live connection, much smaller.
import { doc, getDoc, getFirestore, runTransaction } from "firebase/firestore/lite";

export type CloudCopy = { rev: number; data: string }; // data = the same JSON as in localStorage

const ref = (uid: string) => doc(getFirestore(), "accounts", uid); // the app itself is set up in firebaseAuth.ts

export async function load(uid: string): Promise<CloudCopy | null> {
  const snap = await getDoc(ref(uid));
  return snap.exists() ? (snap.data() as CloudCopy) : null;
}

/** Saves as version baseRev + 1. False (nothing written) if the cloud is no longer at baseRev. */
export const save = (uid: string, baseRev: number, data: string) =>
  runTransaction(getFirestore(), async (tx) => {
    const snap = await tx.get(ref(uid));
    if ((snap.exists() ? (snap.data() as CloudCopy).rev : 0) !== baseRev) return false;
    tx.set(ref(uid), { rev: baseRev + 1, data });
    return true;
  });
