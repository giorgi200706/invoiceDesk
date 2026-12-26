"use client";

import { type FormEvent, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { loadAuth } from "../../account/auth";
import { passwordOk, PasswordRules, type Problem, problemOf } from "../../account/password";
import { btn, btn2, focusHeading, input } from "../../invoice/ui";

const error = "text-sm text-red-700 dark:text-red-400";

/** Asks for the current password too: an open browser alone must not be enough to take over the account. */
export function ChangePassword({ email }: { email: string }) {
  const { t } = useT();
  const a = t.account;
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState(""); // for the rule list
  const [invalid, setInvalid] = useState<"current" | "next" | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  const close = (changed: boolean) => {
    setOpen(false);
    setDone(changed);
    setPassword("");
    setInvalid(null);
    setProblem(null);
    focusHeading();
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
    const form = e.currentTarget;
    const current = field("current").value;
    const next = field("next").value;
    const bad = !current ? "current" : !passwordOk(next) ? "next" : null;
    setInvalid(bad);
    setProblem(null);
    if (bad) return field(bad).focus();
    setBusy(true);
    try {
      await (await loadAuth()).changePassword(current, next);
      close(true);
    } catch (err) {
      setProblem(problemOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col items-start gap-3 border-t border-gray-200 pt-6 dark:border-gray-800" aria-labelledby="password-title">
      <h2 id="password-title" className="text-lg font-semibold">{a.password}</h2>
      <p role="status" className="text-sm text-green-700 empty:sr-only dark:text-green-400">{done && a.passwordChanged}</p>
      {!open ? (
        <button type="button" className={btn2} onClick={() => { setOpen(true); setDone(false); }}>{a.changePassword}</button>
      ) : (
        <form noValidate onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4">
          <input type="email" autoComplete="username" value={email} readOnly hidden /> {/* tells password managers whose password this is */}
          <div className="flex flex-col gap-1">
            <label htmlFor="current" className="text-sm font-medium">{a.currentPassword}</label>
            <input id="current" name="current" type="password" autoComplete="current-password" autoFocus className={`${input} min-h-11`} aria-invalid={invalid === "current"} aria-describedby={invalid === "current" ? "current-error" : undefined} />
            {invalid === "current" && <p id="current-error" role="alert" className={error}>{a.passwordMissing}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="next" className="text-sm font-medium">{a.newPassword}</label>
            <input id="next" name="next" type="password" autoComplete="new-password" className={`${input} min-h-11`} aria-invalid={invalid === "next"} aria-describedby={`${invalid === "next" ? "next-error " : ""}next-rules`} onChange={(e) => setPassword(e.target.value)} />
            {invalid === "next" && <p id="next-error" role="alert" className={error}>{a.passwordWeak}</p>}
            <PasswordRules id="next-rules" password={password} />
          </div>
          {problem && <p role="alert" className={error}>{problem === "wrong" ? a.currentWrong : a[problem]}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={btn} disabled={busy}>{a.changePassword}</button>
            <button type="button" className={btn2} disabled={busy} onClick={() => close(false)}>{t.app.backup.cancel}</button>
          </div>
        </form>
      )}
    </section>
  );
}
