"use client";

import { useState } from "react";
import { amountToGeorgianWords } from "@/lib/amountToGeorgianWords";
import { decimalToGeorgianWords } from "@/lib/decimalToGeorgianWords";
import { type DiffPart, diffText } from "@/lib/textDiff";

type Row = {
  number: string;
  fromFile: string;
  computed: string;
  pass: boolean;
  diff: DiffPart[] | null; // null when there is nothing to compare against
};

// Extra = in the file but not ours (remove it); missing = ours but not in the file (add it).
const EXTRA_CLASS =
  "rounded-sm bg-amber-400/40 px-px text-amber-900 line-through decoration-2 dark:text-amber-200";
const MISSING_CLASS =
  "rounded-sm bg-sky-400/40 px-px text-sky-900 underline decoration-2 underline-offset-2 dark:text-sky-200";

const normalize = (s: string) => s.trim().replace(/\s+/g, " ");

const asText = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

/**
 * Checks one file entry. Two schemas:
 *   {amount, georgian} → amountToGeorgianWords ("… ლარი და … თეთრი")
 *   {number, georgian} → decimalToGeorgianWords ("… მთელი … მეასედი")
 */
function checkEntry(entry: unknown): Row {
  const e = (entry ?? {}) as { amount?: unknown; number?: unknown; georgian?: unknown };
  const isAmount = e.amount !== undefined;
  const number = asText(isAmount ? e.amount : e.number);
  const toWords = isAmount ? amountToGeorgianWords : decimalToGeorgianWords;
  const fromFile = typeof e.georgian === "string" ? e.georgian : "";

  let computed: string;
  let ok = true;
  try {
    computed = toWords(number);
  } catch {
    ok = false;
    computed = number
      ? "შეცდომა: რიცხვი ვერ წავიკითხე"
      : 'შეცდომა: ველი "amount" ან "number" აკლია';
  }
  const pass = ok && fromFile !== "" && normalize(fromFile) === normalize(computed);
  const diff = ok && !pass ? diffText(normalize(fromFile), computed) : null;
  return { number, fromFile, computed, pass, diff };
}

// Upload a JSON array of {amount|number, georgian} and compare each entry with our function.
export function FileCheck() {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setRows(null);
    setError("");
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error("not an array");
      setRows(data.map(checkEntry));
    } catch {
      setError('ფაილი არ არის სწორი JSON მასივი: [{ "amount": 0.01, "georgian": "…" }] ან [{ "number": "…", "georgian": "…" }]');
    }
  }

  const green = rows?.filter((r) => r.pass).length ?? 0;
  const red = (rows?.length ?? 0) - green;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">ფაილის შემოწმება (JSON)</h2>
      <label className="flex w-fit cursor-pointer items-center gap-3 rounded-lg border border-black/15 px-4 py-2 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
        <span>ფაილის ატვირთვა</span>
        <span className="opacity-60">{fileName || "არჩეული არ არის"}</span>
        <input
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = ""; // same file can be chosen again
          }}
        />
      </label>

      {error && (
        <p role="alert" className="rounded-lg bg-red-600 px-4 py-3 font-medium text-white">
          {error}
        </p>
      )}

      {rows && (
        <>
          <div role="status" className="grid grid-cols-3 gap-2 text-center font-medium">
            <p className="rounded-lg bg-black/5 px-3 py-3 dark:bg-white/10">სულ: {rows.length}</p>
            <p className="rounded-lg bg-green-600 px-3 py-3 text-white">✓ სწორი: {green}</p>
            <p className="rounded-lg bg-red-600 px-3 py-3 text-white">✗ არასწორი: {red}</p>
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>განსხვავება:</span>
            <span className={EXTRA_CLASS}>ზედმეტია ფაილში</span>
            <span className={MISSING_CLASS}>აკლია ფაილს</span>
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/15 dark:border-white/20">
                <tr>
                  <th className="py-2 pr-3"></th>
                  <th className="py-2 pr-3">რიცხვი / თანხა</th>
                  <th className="py-2 pr-3">ფაილში</th>
                  <th className="py-2 pr-3">ჩვენი ფუნქცია</th>
                  <th className="py-2">განსხვავება</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr
                    key={i}
                    className={`border-b border-black/5 dark:border-white/10 ${r.pass ? "bg-green-500/10" : "bg-red-500/15"}`}
                  >
                    <td
                      className={`py-2 pr-3 font-bold ${r.pass ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                      aria-label={r.pass ? "სწორი" : "არასწორი"}
                    >
                      {r.pass ? "✓" : "✗"}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 font-mono">{r.number}</td>
                    <td className="py-2 pr-3">{r.fromFile}</td>
                    <td className="py-2 pr-3">{r.computed}</td>
                    <td className="py-2">{r.diff ? <Diff parts={r.diff} /> : r.pass ? "—" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Shows one diff; a changed space is drawn as "␣" so it can be seen. */
function Diff({ parts }: { parts: DiffPart[] }) {
  return (
    <span>
      {parts.map((p, i) => {
        if (p.type === "same") return <span key={i}>{p.text}</span>;
        const text = p.text.replace(/ /g, "␣");
        return p.type === "extra" ? (
          <del key={i} className={EXTRA_CLASS} title="ზედმეტია ფაილში">{text}</del>
        ) : (
          <ins key={i} className={MISSING_CLASS} title="აკლია ფაილს">{text}</ins>
        );
      })}
    </span>
  );
}
