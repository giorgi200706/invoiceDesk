import type { MetadataRoute } from "next";
import { abs } from "@/lib/site";

export const dynamic = "force-static";

// Note: on a GitHub *project* site crawlers only read robots.txt at the domain root, so indexing
// rules are also set per page (meta robots); the sitemap is submitted in Search Console.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: abs("/sitemap.xml") };
}
