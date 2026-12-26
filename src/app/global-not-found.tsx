import "./globals.css";
import type { Metadata } from "next";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { SITE_NAME } from "@/lib/site";
import { Csp } from "./Csp";
import { fontVars } from "./fonts";
import { NotFoundText } from "./NotFoundText";
import { ThemeScript } from "./theme/ThemeScript";

export const metadata: Metadata = { title: `404 · ${SITE_NAME}` };

/** Any unknown address (GitHub Pages serves it as 404.html). */
export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning className={`${fontVars} antialiased`}>
      <head>
        <Csp />
        <ThemeScript />
      </head>
      <body>
        <LanguageProvider>
          <NotFoundText />
        </LanguageProvider>
      </body>
    </html>
  );
}
