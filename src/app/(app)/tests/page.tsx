import type { Metadata } from "next";
import { abs } from "@/lib/site";
import { FileCheck } from "./FileCheck";
import { TestResults, TestsHeader } from "./TestResults";

export const metadata: Metadata = {
  title: "Tests · Invoice Desk",
  robots: { index: false, follow: false },
  alternates: { canonical: abs("/tests/") },
};

export default function TestsPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-16">
      <TestsHeader />
      <FileCheck />
      <TestResults />
    </main>
  );
}
