import "@/app/globals.css";
import { Csp } from "@/app/Csp";
import type { Metadata, Viewport } from "next";
import { fontVars } from "@/app/fonts";
import { ThemeScript } from "@/app/theme/ThemeScript";
import { pageMetadata } from "@/lib/seo";
import { LANDING_PATH, SITE_NAME, SITE_URL, type Locale } from "@/lib/site";
import { COPY } from "./content";
import { PwaRegister } from "@/app/pwa/PwaRegister";

/** <html> for a landing language group: a separate root layout per language gives the right lang attribute. */
export function LandingRoot({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  return (
    <html lang={lang} suppressHydrationWarning className={`${fontVars} antialiased`}>
      {/* eslint-disable-next-line @next/next/no-head-element -- root layout head, same as the app layout */}
      <head>
        <Csp />
        <ThemeScript />
      </head>
      <body className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}

export function landingMetadata(lang: Locale): Metadata {
  const c = COPY[lang];
  return {
    metadataBase: new URL(SITE_URL + "/"),
    applicationName: SITE_NAME,
    ...pageMetadata({
      title: c.metaTitle,
      description: c.metaDescription,
      path: LANDING_PATH[lang],
      locale: lang,
      alternates: true,
    }),
  };
}

export const landingViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#070b16" },
  ],
};
