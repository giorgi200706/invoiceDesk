import type { Metadata } from "next";
import { abs, HREFLANG, LANDING_PATH, LOCALES, OG_LOCALE, SITE_NAME, type Locale } from "./site";

export const OG_IMAGE = { url: abs("/og.png"), width: 1200, height: 630, alt: SITE_NAME };

type Opts = {
  title: string;
  description: string;
  /** Site path with trailing slash: "/", "/en/", "/words/". */
  path: string;
  locale?: Locale;
  /** Landing pages: link all language versions. */
  alternates?: boolean;
  noindex?: boolean;
};

export function pageMetadata({ title, description, path, locale = "ka", alternates, noindex }: Opts): Metadata {
  const url = abs(path);
  return {
    title,
    description,
    alternates: {
      canonical: url,
      ...(alternates && {
        languages: {
          ...Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], abs(LANDING_PATH[l])])),
          "x-default": abs(LANDING_PATH.ka),
        },
      }),
    },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: SITE_NAME,
      locale: OG_LOCALE[locale],
      images: [OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
    // iPhone/iPad: "Add to Home Screen" opens full screen with our name
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
    formatDetection: { telephone: false },
    ...(noindex && { robots: { index: false, follow: false } }),
  };
}

/** Safe JSON for <script type="application/ld+json">. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
