"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";
import { LANDING_PATH } from "@/lib/site";
import { LogoMark } from "./brand/Logo";
import { btn, btn2 } from "./invoice/ui";

export function NotFoundText() {
  const { t, lang } = useT();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <LogoMark />
      <h1 className="text-2xl font-semibold tracking-tight">{t.notFound.title}</h1>
      <p className="text-slate-600 dark:text-slate-300">{t.notFound.text}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/app" className={btn}>{t.notFound.app}</Link>
        <Link href={LANDING_PATH[lang]} className={btn2}>{t.notFound.about}</Link>
      </div>
    </main>
  );
}
