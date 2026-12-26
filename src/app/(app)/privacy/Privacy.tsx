"use client";

import { useT } from "@/i18n/LanguageProvider";

/** Must stay true to what the code does: update it with every change to what is stored, where, or how it is deleted. */
export function Privacy() {
  const p = useT().t.privacy;
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold sm:text-3xl">{p.title}</h1>
      {p.sections.map((s) => (
        <section key={s.h}>
          <h2 className="text-lg font-semibold">{s.h}</h2>
          <p className="mt-1 text-slate-700 dark:text-slate-300">{s.p}</p>
        </section>
      ))}
      <a href="https://github.com/giorgi200706/invoiceDesk/issues" className="self-start text-blue-700 hover:underline dark:text-blue-300">{p.contact}</a>
      <p className="text-sm text-slate-600 dark:text-slate-400">{p.updated}</p>
    </main>
  );
}
