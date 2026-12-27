/** The main public address (Firebase Hosting), also in the GitHub Pages copy, so search engines pick this one. */
export const SITE_URL = "https://invoicedesk-4a226.web.app";
export const SITE_NAME = "Invoice Desk";
/** "/invoiceDesk" on GitHub Pages, "" locally (next.config.ts). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const LOCALES = ["ka", "en", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const OG_LOCALE: Record<Locale, string> = { ka: "ka_GE", en: "en_US", ru: "ru_RU" };
export const HREFLANG: Record<Locale, string> = { ka: "ka", en: "en", ru: "ru" };
/** Path of each landing page (with trailing slash, as exported). */
export const LANDING_PATH: Record<Locale, string> = { ka: "/ka/", en: "/", ru: "/ru/" };

/** Absolute public URL for a site path like "/en/". */
export const abs = (path: string) => SITE_URL + path;
/** Site-relative href that includes the base path (for plain <a> tags). */
export const href = (path: string) => BASE_PATH + path;
