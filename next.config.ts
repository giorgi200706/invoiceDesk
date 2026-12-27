import type { NextConfig } from "next";

// GitHub Pages build (GITHUB_PAGES=1): static files in out/, served under /invoiceDesk.
// Firebase Hosting build (FIREBASE_HOSTING=1, set by firebase.json): the same files, served at the site root.
// Local dev and other builds stay at the site root.
const pages = process.env.GITHUB_PAGES === "1";
const staticExport = pages || process.env.FIREBASE_HOSTING === "1";
const basePath = pages ? "/invoiceDesk" : "";
// Service-worker cache version: follows the build (commit in CI, build time locally), so old caches are dropped.
const buildId = process.env.GITHUB_SHA?.slice(0, 12) || Date.now().toString(36);

const nextConfig: NextConfig = {
  devIndicators: false, // the dev-only "N" badge covers the menu (phone bar and rail); errors still show
  // Off everywhere: not supported with static export (and route segment config like
  // `dynamic = "force-static"` is rejected when it is on); the app keeps all data in the browser anyway.
  cacheComponents: false,
  partialPrefetching: false,
  experimental: { globalNotFound: true }, // several root layouts, so one 404 page needs this: app/global-not-found.tsx
  ...(staticExport && { output: "export", basePath, trailingSlash: true, images: { unoptimized: true } }),
  env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_BUILD_ID: buildId },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
