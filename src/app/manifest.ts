import type { MetadataRoute } from "next";
import { BASE_PATH, SITE_NAME } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: "Free invoice generator: PDF, print, amount in words.",
    id: BASE_PATH + "/app/",
    start_url: BASE_PATH + "/app/",
    scope: BASE_PATH + "/",
    display: "standalone",
    orientation: "any",
    lang: "en",
    dir: "ltr",
    categories: ["business", "finance", "productivity"],
    // Long-press the app icon (Android) / right-click (desktop) for these.
    shortcuts: [
      { name: "ახალი ინვოისი", short_name: "ინვოისი", url: BASE_PATH + "/app/#new", icons: [{ src: BASE_PATH + "/icon2.png", sizes: "192x192" }] },
      { name: "დაფა", short_name: "დაფა", url: BASE_PATH + "/app/#dashboard", icons: [{ src: BASE_PATH + "/icon2.png", sizes: "192x192" }] },
    ],
    background_color: "#ffffff",
    theme_color: "#ffffff", // same as the page's light theme-color meta
    icons: [
      { src: BASE_PATH + "/icon2.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: BASE_PATH + "/icon3.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: BASE_PATH + "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
