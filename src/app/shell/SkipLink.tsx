"use client";

import { useT } from "../../i18n/LanguageProvider";

/** First tab stop: jumps to <main>. A button-like link, not "#main": the URL hash is the app's route. */
export function SkipLink() {
  const { t } = useT();
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        const main = document.querySelector<HTMLElement>("main");
        if (!main) return;
        main.tabIndex = -1;
        main.style.outline = "none"; // a focus ring around the whole page helps nobody
        main.focus();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-blue-600 print:hidden"
    >
      {t.skipToMain}
    </a>
  );
}
