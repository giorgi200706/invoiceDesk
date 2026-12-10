import type { Metadata } from "next";
import Link from "next/link";
import { FileCheck } from "./FileCheck";
import { TestResults } from "./TestResults";

export const metadata: Metadata = { title: "Tests · Invoice Generator" };

export default function TestsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-16">
      <Link href="/" className="text-sm opacity-60 hover:opacity-100">
        ← მთავარი
      </Link>
      <h1 className="text-2xl font-semibold">ტესტები</h1>
      <FileCheck />
      <TestResults />
    </main>
  );
}
