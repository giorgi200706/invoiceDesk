"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";

export function WordsHeading() {
  const { t } = useT();
  return <h1 className="text-2xl font-semibold">{t.words.title}</h1>;
}

export function WordsTestsLink() {
  const { t } = useT();
  return (
    <Link href="/tests" className="text-sm opacity-60 hover:opacity-100">
      {t.words.testsLink}
    </Link>
  );
}
