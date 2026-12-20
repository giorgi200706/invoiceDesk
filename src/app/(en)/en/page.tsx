import type { Metadata } from "next";
import { abs, href, SITE_NAME } from "@/lib/site";

// Old address: English moved to "/" (ADR-20). Static export has no server redirects.
export const metadata: Metadata = {
  title: SITE_NAME,
  alternates: { canonical: abs("/") },
  robots: { index: false, follow: true },
};

export default function Page() {
  const root = href("/");
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=${root}`} />
      <main style={{ padding: 24 }}>
        <p>
          This page moved: <a href={root}>{SITE_NAME}</a>
        </p>
      </main>
    </>
  );
}
