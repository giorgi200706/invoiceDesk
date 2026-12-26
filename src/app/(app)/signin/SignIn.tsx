"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { validateEmail } from "@/lib/validate";
import { focusAccountLink } from "../../account/AccountLink";
import { loadAuth } from "../../account/auth";
import { passwordOk, PasswordRules, type Problem, problemOf } from "../../account/password";
import { btn, input } from "../../invoice/ui";
import { accountId, useAccountId } from "../../store";

const CLOSED_BY_USER = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];
const error = "text-sm text-red-700 dark:text-red-400";
const link = "inline-flex min-h-6 items-center text-sm text-blue-700 hover:underline dark:text-blue-300";

/** One form for signing in and signing up with e-mail; the Google button does both (the first sign-in creates the account). */
export function SignIn() {
  const { t, lang } = useT();
  const a = t.account;
  const id = useAccountId();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [signingUp, setSigningUp] = useState(false);
  const [password, setPassword] = useState(""); // for the rule list; the form itself is read on submit
  const [invalid, setInvalid] = useState<"email" | "password" | null>(null);
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    if (accountId()) router.replace("/profile"); // not `id`: it is null for a moment while the page hydrates
  }, [id, router]);
  // Firebase loads with the page, not on the Google button: a download between click and popup gets the popup blocked.
  useEffect(() => {
    loadAuth().then(() => setReady(true), () => setProblem("failed"));
  }, []);

  const run = async (action: (auth: Awaited<ReturnType<typeof loadAuth>>) => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    setSentTo("");
    try {
      await action(await loadAuth());
      return true;
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (!CLOSED_BY_USER.includes(code)) setProblem(problemOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** The typed e-mail, or null after pointing at the mistake. */
  const readEmail = (form: HTMLFormElement) => {
    const field = form.elements.namedItem("email") as HTMLInputElement;
    const email = field.value.trim();
    const ok = !!email && !validateEmail(email);
    setInvalid(ok ? null : "email");
    if (!ok) field.focus();
    return ok ? email : null;
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = readEmail(e.currentTarget);
    if (!email) return;
    const field = e.currentTarget.elements.namedItem("password") as HTMLInputElement;
    const pass = field.value;
    if (signingUp ? !passwordOk(pass) : !pass) {
      setInvalid("password");
      field.focus();
      return;
    }
    if (await run((auth) => (signingUp ? auth.signUp(email, pass) : auth.signInWithPassword(email, pass)))) focusAccountLink();
  };

  const reset = async (form: HTMLFormElement) => {
    const email = readEmail(form);
    if (email && (await run((auth) => auth.resetPassword(email, lang)))) setSentTo(email);
  };

  const waiting = busy || (!ready && !problem); // stays usable when Firebase didn't load (offline): the click tries again
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-12">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-6 dark:border-slate-700">
        <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{a.signInTitle}</h1>
        <p className="text-slate-700 dark:text-slate-300">{a.note}</p>
        {problem && <p role="alert" className={error}>{a[problem]}</p>}
        {/* The button is off until the page's script runs: a plain submit would put the password in the address. */}
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-sm font-medium">{a.email}</label>
            <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} className={`${input} min-h-11`} aria-invalid={invalid === "email"} aria-describedby={invalid === "email" ? "email-error" : undefined} />
            {invalid === "email" && <p id="email-error" role="alert" className={error}>{t.err.email}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="password" className="text-sm font-medium">{a.password}</label>
            <input id="password" name="password" type="password" autoComplete={signingUp ? "new-password" : "current-password"} className={`${input} min-h-11`} aria-invalid={invalid === "password"} aria-describedby={`${invalid === "password" ? "password-error " : ""}${signingUp ? "password-rules" : ""}`.trim() || undefined} onChange={(e) => setPassword(e.target.value)} />
            {invalid === "password" && <p id="password-error" role="alert" className={error}>{signingUp ? a.passwordWeak : a.passwordMissing}</p>}
            {signingUp ? (
              <PasswordRules id="password-rules" password={password} />
            ) : (
              <button type="button" disabled={waiting} onClick={(e) => reset(e.currentTarget.form!)} className={`${link} self-start disabled:opacity-40`}>{a.forgot}</button>
            )}
          </div>
          <p role="status" className="text-sm break-words empty:sr-only">{sentTo && fmt(a.resetSent, { email: sentTo })}</p>
          <button type="submit" disabled={waiting} className={`${btn} min-h-11`}>{signingUp ? a.signUp : a.signIn}</button>
        </form>
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          {signingUp ? a.haveAccount : a.newHere}
          <button type="button" className={link} onClick={() => { setSigningUp(!signingUp); setInvalid(null); setProblem(null); setSentTo(""); }}>{signingUp ? a.signIn : a.toSignUp}</button>
        </p>
        <p className="flex items-center gap-3 text-sm text-slate-600 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200 dark:text-slate-300 dark:before:bg-slate-700 dark:after:bg-slate-700">{a.or}</p>
        <button
          type="button"
          disabled={waiting}
          onClick={async () => { if (await run((auth) => auth.signIn(lang))) focusAccountLink(); }}
          className="inline-flex min-h-11 items-center justify-center gap-3 rounded-lg border border-gray-400 px-4 py-2 font-medium hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-40 dark:hover:bg-gray-800"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
          </svg>
          {a.google}
        </button>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Link href="/app" className={link}>{a.without}</Link>
          <Link href="/privacy" className={link}>{t.privacy.title}</Link>
        </div>
      </div>
    </main>
  );
}
