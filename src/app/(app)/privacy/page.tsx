import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Privacy } from "./Privacy";

export const metadata: Metadata = pageMetadata({
  title: "Privacy | Invoice Desk",
  description: "What Invoice Desk stores, where it is kept, and how to delete it.",
  path: "/privacy/",
  locale: "en",
});

export default function PrivacyPage() {
  return <Privacy />;
}
