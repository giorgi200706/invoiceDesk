import type { NextConfig } from "next";

// GitHub Pages build (GITHUB_PAGES=1): static files in out/, served under /invoiceDesk.
// Local dev and other builds stay at the site root.
const pages = process.env.GITHUB_PAGES === "1";
const basePath = pages ? "/invoiceDesk" : "";

const nextConfig: NextConfig = {
  // Not supported with static export; the app keeps all data in the browser anyway.
  cacheComponents: !pages,
  partialPrefetching: !pages,
  ...(pages && { output: "export", basePath, trailingSlash: true, images: { unoptimized: true } }),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
