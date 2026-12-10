"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";

export function WordsTestsLink() {
  const { t } = useT();
  return (
    <Link href="/tests" className="text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100">
      {t.words.testsLink}
    </Link>
  );
}
