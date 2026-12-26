// The only file that imports Firebase. Load it with import() (see auth.ts), so visitors who don't sign in never download it.
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from "firebase/auth";
import { firebaseConfig } from "@/lib/firebaseConfig";
import type { Account } from "./auth";

const auth = getAuth(initializeApp(firebaseConfig!)); // the sign-in button is hidden without a config

export const watch = (cb: (a: Account | null) => void) =>
  onAuthStateChanged(auth, (u) => cb(u && { uid: u.uid, name: u.displayName ?? "", email: u.email ?? "" }));

export function signIn(lang: string) {
  auth.languageCode = lang;
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" }); // shared computers: always ask which account
  return signInWithPopup(auth, google);
}

export const signOut = () => firebaseSignOut(auth);
