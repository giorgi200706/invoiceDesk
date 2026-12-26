// The only file that imports Firebase. Load it with import() (see auth.ts), so visitors who don't sign in never download it.
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword, EmailAuthProvider, getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut as firebaseSignOut, updatePassword, type User,
} from "firebase/auth";
import { firebaseConfig } from "@/lib/firebaseConfig";
import type { Account } from "./auth";

const auth = getAuth(initializeApp(firebaseConfig!)); // the sign-in button is hidden without a config

const hasPassword = (u: User) => u.providerData.some((p) => p.providerId === "password");

/** The part of the e-mail before "@"; the Google name only if there is no password (Firebase keeps that name on an account used both ways). */
function username(u: User) {
  const fromEmail = (u.email ?? "").split("@")[0];
  return hasPassword(u) ? fromEmail : u.displayName || fromEmail;
}

export const watch = (cb: (a: Account | null) => void) =>
  onAuthStateChanged(auth, (u) => cb(u && { uid: u.uid, name: username(u), email: u.email ?? "", hasPassword: hasPassword(u) }));

export function signIn(lang: string) {
  auth.languageCode = lang;
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" }); // shared computers: always ask which account
  return signInWithPopup(auth, google);
}

export const signInWithPassword = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password);
export const signUp = (email: string, password: string) => createUserWithEmailAndPassword(auth, email, password);

export function resetPassword(email: string, lang: string) {
  auth.languageCode = lang; // of the e-mail
  return sendPasswordResetEmail(auth, email);
}

export async function changePassword(current: string, next: string) {
  const user = auth.currentUser!;
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, current));
  await updatePassword(user, next);
}

export const signOut = () => firebaseSignOut(auth);
