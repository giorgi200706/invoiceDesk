import type { MetadataRoute } from "next";
import { abs, HREFLANG, LANDING_PATH, LOCALES } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = {
    ...Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], abs(LANDING_PATH[l])])),
    "x-default": abs(LANDING_PATH.en),
  };
  return [
    ...LOCALES.map((l) => ({
      url: abs(LANDING_PATH[l]),
      changeFrequency: "monthly" as const,
      priority: l === "en" ? 1 : 0.9,
      alternates: { languages },
    })),
    { url: abs("/words/"), changeFrequency: "monthly", priority: 0.8 },
    { url: abs("/app/"), changeFrequency: "monthly", priority: 0.7 },
    { url: abs("/privacy/"), changeFrequency: "yearly", priority: 0.2 },
  ];
}
