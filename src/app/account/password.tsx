import { useT } from "@/i18n/LanguageProvider";
import { passwordRules } from "@/lib/validate";

/** Firebase's error → our message in t.account; anything else = "failed". */
const PROBLEMS = {
  "auth/popup-blocked": "blocked",
  "auth/invalid-credential": "wrong",
  "auth/user-not-found": "wrong",
  "auth/wrong-password": "wrong",
  "auth/email-already-in-use": "taken",
  "auth/too-many-requests": "tooMany",
} as const;
export type Problem = (typeof PROBLEMS)[keyof typeof PROBLEMS] | "failed";
export const problemOf = (e: unknown): Problem => PROBLEMS[(e as { code?: string }).code as keyof typeof PROBLEMS] ?? "failed";

export const passwordOk = (v: string) => Object.values(passwordRules(v)).every(Boolean);

/** What a new password needs, ticked off while typing. */
export function PasswordRules({ id, password }: { id: string; password: string }) {
  const { t } = useT();
  const rules = passwordRules(password);
  return (
    <ul id={id} className="text-sm">
      {(["length", "upper", "digit"] as const).map((r) => (
        <li key={r} className={`flex ${rules[r] ? "text-green-700 dark:text-green-400" : "text-slate-600 dark:text-slate-300"}`}>
          <span className="w-5 shrink-0">{rules[r] ? "✓" : "•"}</span>{t.account.passwordRules[r]}
        </li>
      ))}
    </ul>
  );
}
