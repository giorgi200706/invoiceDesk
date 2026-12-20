"use client";

import { useState } from "react";
import { type Dict, fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { amountToGeorgianWords } from "@/lib/amountToGeorgianWords";
import { decimalToGeorgianWords } from "@/lib/decimalToGeorgianWords";
import { type DiffPart, diffText } from "@/lib/textDiff";

type FileText = Dict["testsPage"]["file"];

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
function checkEntry(entry: unknown, f: FileText): Row {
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
    computed = number ? f.unreadable : f.missingField;
  }
  const pass = ok && fromFile !== "" && normalize(fromFile) === normalize(computed);
  const diff = ok && !pass ? diffText(normalize(fromFile), computed) : null;
  return { number, fromFile, computed, pass, diff };
}

// Upload a JSON array of {amount|number, georgian} and compare each entry with our function.
export function FileCheck() {
  const { t } = useT();
  const f = t.testsPage.file;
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
      setRows(data.map((e) => checkEntry(e, f)));
    } catch {
      setError(f.badJson);
    }
  }

  const green = rows?.filter((r) => r.pass).length ?? 0;
  const red = (rows?.length ?? 0) - green;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{f.title}</h2>
      <label className="flex w-fit cursor-pointer items-center gap-3 rounded-lg border border-black/15 px-4 py-2 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
        <span>{f.upload}</span>
        <span className="text-slate-600 dark:text-slate-300">{fileName || f.none}</span>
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
        <p role="alert" className="rounded-lg bg-red-700 px-4 py-3 font-medium text-white">
          {error}
        </p>
      )}

      {rows && (
        <>
          <div role="status" className="grid grid-cols-3 gap-2 text-center font-medium">
            <p className="rounded-lg bg-black/5 px-3 py-3 dark:bg-white/10">{fmt(f.total, { n: rows.length })}</p>
            <p className="rounded-lg bg-green-700 px-3 py-3 text-white">{fmt(f.right, { n: green })}</p>
            <p className="rounded-lg bg-red-700 px-3 py-3 text-white">{fmt(f.wrong, { n: red })}</p>
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>{f.diff}</span>
            <span className={EXTRA_CLASS}>{f.extra}</span>
            <span className={MISSING_CLASS}>{f.missing}</span>
          </p>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={f.title}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/15 dark:border-white/20">
                <tr>
                  <th className="py-2 pr-3"><span className="sr-only">{t.testsPage.colResult}</span></th>
                  <th className="py-2 pr-3">{f.colNumber}</th>
                  <th className="py-2 pr-3">{f.colFile}</th>
                  <th className="py-2 pr-3">{f.colOurs}</th>
                  <th className="py-2">{f.colDiff}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr
                    key={i}
                    className={`border-b border-black/5 dark:border-white/10 ${r.pass ? "bg-green-500/10" : "bg-red-500/15"}`}
                  >
                    <td
                      className={`py-2 pr-3 font-bold ${r.pass ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}
                      aria-label={r.pass ? f.ok : f.notOk}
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
  const { t } = useT();
  return (
    <span>
      {parts.map((p, i) => {
        if (p.type === "same") return <span key={i}>{p.text}</span>;
        const text = p.text.replace(/ /g, "␣");
        return p.type === "extra" ? (
          <del key={i} className={EXTRA_CLASS} title={t.testsPage.file.extra}>{text}</del>
        ) : (
          <ins key={i} className={MISSING_CLASS} title={t.testsPage.file.missing}>{text}</ins>
        );
      })}
    </span>
  );
}
