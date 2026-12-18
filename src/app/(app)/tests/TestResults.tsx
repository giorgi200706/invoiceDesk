"use client";

import {
  amountToGeorgianWords,
  sanitizeAmountInput,
} from "@/lib/amountToGeorgianWords";
import {
  INVALID_AMOUNT_CASES,
  SANITIZE_CASES,
  VALID_AMOUNT_CASES,
} from "@/lib/amountToGeorgianWords.cases";
import { decimalToGeorgianWords } from "@/lib/decimalToGeorgianWords";
import {
  INVALID_DECIMAL_CASES,
  VALID_DECIMAL_CASES,
} from "@/lib/decimalToGeorgianWords.cases";
import { discountFromTotal, discountTetri, formatPct, formatTetri, invoiceNumber, lineTotalTetri, parseDiscountPct, vatTetri } from "@/lib/invoice";
import {
  DISCOUNT_CASES,
  DISCOUNT_FROM_TOTAL_CASES,
  INVALID_DISCOUNT_FROM_TOTAL_CASES,
  PARSE_DISCOUNT_PCT_CASES,
  INVALID_DISCOUNT_CASES,
  INVALID_VAT_CASES,
  VAT_CASES,
  INVALID_INVOICE_NUMBER_CASES,
  INVALID_LINE_CASES,
  INVOICE_NUMBER_CASES,
  LINE_TOTAL_CASES,
} from "@/lib/invoice.cases";
import { numberToGeorgianWords } from "@/lib/numberToGeorgianWords";
import { validateCode, validateEmail, validateIban, validatePhone } from "@/lib/validate";
import { CODE_CASES, EMAIL_CASES, IBAN_CASES, PHONE_CASES } from "@/lib/validate.cases";

const verdict = (err: string) => (err ? "არასწორი" : "სწორი");
const asExpected = <T,>(cases: ReadonlyArray<readonly [T, boolean]>) =>
  cases.map(([v, ok]) => [v, ok ? "სწორი" : "არასწორი"] as const);
import { daysInMonth, formatDisplayDate, isValidIso } from "@/lib/calendar";
import { DISPLAY_CASES, MONTH_LENGTH_CASES, VALID_ISO_CASES } from "@/lib/calendar.cases";
import { STATS_ACTUAL, STATS_CASES } from "@/lib/stats.cases";
import { buildIndex, searchIndex } from "@/lib/search";
import { ROWS, SEARCH_CASES, rowFields } from "@/lib/search.cases";
import { DEMO_CASES, DEMO_CHECKS } from "@/lib/demoData.cases";
import { detectLang } from "@/lib/detectLang";
import { DETECT_LANG_CASES } from "@/lib/detectLang.cases";
import { layoutInvoice } from "@/lib/invoiceLayout";
import { LAYOUT_CASES, LAYOUT_INVALID } from "@/lib/invoiceLayout.cases";
import { calcToText } from "@/lib/calc";
import { CALC_CASES, INVALID_CALC_CASES } from "@/lib/calc.cases";
import { georgianToLatin, latinToGeorgian } from "@/lib/georgianLayout";
import { GEORGIAN_TO_LATIN_CASES, LATIN_TO_GEORGIAN_CASES } from "@/lib/georgianLayout.cases";
import { diffToMarkup } from "@/lib/textDiff";
import { DIFF_CASES } from "@/lib/textDiff.cases";
import { parseCsv } from "@/lib/csv";
import { BACKUP_CASES, BACKUP_CHECKS, CSV_PARSE_CASES } from "@/lib/backup.cases";
import { XLSX_CASES, XLSX_CHECKS } from "@/lib/xlsx.cases";
import { useEffect, useState } from "react";
import { INVALID_CASES, VALID_CASES } from "@/lib/numberToGeorgianWords.cases";

type Result = { input: string; expected: string; actual: string; pass: boolean };

type Suite = { title: string; results: Result[] };

/** Runs a function over valid cases (exact output) and invalid ones (must throw RangeError). */
function runSuite<T>(
  fn: (input: T) => string,
  valid: ReadonlyArray<readonly [T, string]>,
  invalid: ReadonlyArray<T>,
): Result[] {
  const show = (input: T): string =>
    typeof input === "string"
      ? `"${input}"`
      : Array.isArray(input)
        ? input.map((x) => show(x)).join(" → ")
        : String(input);

  const validResults = valid.map(([input, expected]) => {
    let actual: string;
    try {
      actual = fn(input);
    } catch (e) {
      actual = `შეცდომა: ${(e as Error).message}`;
    }
    return { input: show(input), expected, actual, pass: actual === expected };
  });

  const invalidResults = invalid.map((input) => {
    const expected = "RangeError";
    let actual: string;
    try {
      actual = `"${fn(input)}"`;
    } catch (e) {
      actual = (e as Error).name;
    }
    return { input: show(input), expected, actual, pass: actual === expected };
  });

  return [...validResults, ...invalidResults];
}

const searchIdx = buildIndex([...ROWS], rowFields);

// Runs in the browser, against the same code users get.
/** The Excel checks are async (zip streams), so they fill in after the first render. */
function useXlsxResults(): Result[] {
  const [results, setResults] = useState<Result[]>(() =>
    XLSX_CASES.map(([name, expected]) => ({ input: name, expected, actual: "…", pass: false })),
  );
  useEffect(() => {
    Promise.all(
      XLSX_CASES.map(async ([name, expected]) => {
        const actual = await XLSX_CHECKS[name]().catch((e: Error) => `შეცდომა: ${e.message}`);
        return { input: name, expected, actual, pass: actual === expected };
      }),
    ).then(setResults);
  }, []);
  return results;
}

export function TestResults() {
  const xlsxResults = useXlsxResults();
  const suites: Suite[] = [
    {
      title: "თანხა სიტყვებით (ლარი და თეთრი)",
      results: runSuite(amountToGeorgianWords, VALID_AMOUNT_CASES, INVALID_AMOUNT_CASES),
    },
    {
      title: "ათწილადი სიტყვებით (მთელი და მეასედი)",
      results: runSuite(decimalToGeorgianWords, VALID_DECIMAL_CASES, INVALID_DECIMAL_CASES),
    },
    {
      title: "ინვოისის ხაზის ჯამი (რაოდენობა × ფასი)",
      results: runSuite(
        ([q, p]: readonly [string, string]) => {
          const t = lineTotalTetri(q, p);
          if (t === null) throw new RangeError("invalid");
          return formatTetri(t);
        },
        LINE_TOTAL_CASES,
        INVALID_LINE_CASES,
      ),
    },
    {
      title: "ენის ამოცნობა (შენახული → ბრაუზერის ენა → სასაათო სარტყელი)",
      results: runSuite(
        (label: string) => detectLang(DETECT_LANG_CASES.find(([l]) => l === label)![1]),
        DETECT_LANG_CASES.map(([label, , want]) => [label, want] as const),
        [],
      ),
    },
    {
      title: "ინვოისის გვერდები (A4: 10 ხაზი / 22 + 18, მაქს. 40)",
      results: runSuite(
        (n: number) => layoutInvoice(n).pages.map((p) => `${p.from}+${p.rows}`).join(" | "),
        LAYOUT_CASES.map(([n, pages]) => [n, pages.map(([f, r]) => `${f}+${r}`).join(" | ")] as const),
        LAYOUT_INVALID,
      ),
    },
    {
      title: "ფასდაკლება (ნებისმიერი %)",
      results: runSuite(
        ([sub, pct]: readonly [number, number]) => formatTetri(discountTetri(sub, pct)),
        DISCOUNT_CASES,
        INVALID_DISCOUNT_CASES,
      ),
    },
    {
      title: "ფასდაკლება შეთანხმებული ჯამიდან",
      results: runSuite(
        ([sub, agreed]: readonly [number, number]) => {
          const { discount, pct } = discountFromTotal(sub, agreed);
          return `${formatTetri(discount)} · ${formatPct(pct)}%`;
        },
        DISCOUNT_FROM_TOTAL_CASES,
        INVALID_DISCOUNT_FROM_TOTAL_CASES,
      ),
    },
    {
      title: "დღგ 18% (ფასში შედის / ზემოდან)",
      results: runSuite(
        ([amount, included]: readonly [number, boolean]) => formatTetri(vatTetri(amount, included)),
        VAT_CASES,
        INVALID_VAT_CASES,
      ),
    },
    {
      title: "ფასდაკლების % ველი",
      results: runSuite((input: string) => String(parseDiscountPct(input)), PARSE_DISCOUNT_PCT_CASES, []),
    },
    {
      title: "ინვოისის ნომერი (თარიღი-ნომერი)",
      results: runSuite(
        ([d, n]: readonly [string, number]) => invoiceNumber(d, n),
        INVOICE_NUMBER_CASES,
        INVALID_INVOICE_NUMBER_CASES,
      ),
    },
    {
      title: "ველების შემოწმება: ელ-ფოსტა",
      results: runSuite((v: string) => verdict(validateEmail(v)), asExpected(EMAIL_CASES), []),
    },
    {
      title: "ველების შემოწმება: IBAN (GE, საკონტროლო ციფრები)",
      results: runSuite((v: string) => verdict(validateIban(v)), asExpected(IBAN_CASES), []),
    },
    {
      title: "ველების შემოწმება: საიდ. კოდი / პირადი ნომერი",
      results: runSuite(
        ([v, k]: readonly [string, "company" | "person"]) => verdict(validateCode(v, k)),
        asExpected(CODE_CASES),
        [],
      ),
    },
    {
      title: "ველების შემოწმება: ტელეფონი",
      results: runSuite((v: string) => verdict(validatePhone(v)), asExpected(PHONE_CASES), []),
    },
    {
      title: "შეყვანის ფილტრი (მინუსი და ასოები იშლება)",
      results: runSuite(sanitizeAmountInput, SANITIZE_CASES, []),
    },
    {
      title: "კალკულატორი (შედეგი ჩასმამდე)",
      results: runSuite(
        (expr: string) => {
          const r = calcToText(expr);
          if (r === null) throw new RangeError(`Invalid expression "${expr}"`);
          return r;
        },
        CALC_CASES,
        INVALID_CALC_CASES,
      ),
    },
    {
      title: "კალენდარი: თარიღის ჩვენება (ka / en / ru)",
      results: runSuite(
        ([iso, locale]: readonly [string, "ka" | "en" | "ru"]) => formatDisplayDate(iso, locale),
        DISPLAY_CASES.map(([iso, locale, out]) => [[iso, locale] as const, out] as const),
        [],
      ),
    },
    {
      title: "კალენდარი: თარიღის შემოწმება და თვის დღეები",
      results: [
        ...runSuite((iso: string) => String(isValidIso(iso)), VALID_ISO_CASES.map(([iso, ok]) => [iso, String(ok)] as const), []),
        ...runSuite(
          ([y, m]: readonly [number, number]) => String(daysInMonth(y, m)),
          MONTH_LENGTH_CASES.map(([y, m, n]) => [[y, m] as const, String(n)] as const),
          [],
        ),
      ],
    },
    {
      title: "დაფა: კვირები, კვარტლები, ჯამები",
      results: runSuite((id: string) => STATS_ACTUAL[id](), STATS_CASES, []),
    },
    {
      title: "ავტოშევსება: ძებნა სახელით ან კოდით",
      results: runSuite(
        (q: string) => searchIndex(searchIdx, q).map((m) => m.item.name).join(", ") || "∅",
        SEARCH_CASES.map(([q, names]) => [q, names.join(", ") || "∅"] as const),
        [],
      ),
    },
    {
      title: "სადემონსტრაციო მონაცემები (ბოსტნეულის მოვაჭრე)",
      results: runSuite((name: string) => DEMO_CHECKS[name](), DEMO_CASES, []),
    },
    {
      title: "ლათინური → ქართული (კლავიატურა)",
      results: runSuite(latinToGeorgian, LATIN_TO_GEORGIAN_CASES, []),
    },
    {
      title: "ქართული → ლათინური",
      results: runSuite(georgianToLatin, GEORGIAN_TO_LATIN_CASES, []),
    },
    {
      title: "ტექსტების შედარება ([+ზედმეტი] [-აკლია])",
      results: runSuite(
        ([checked, correct]: readonly [string, string]) => diffToMarkup(checked, correct),
        DIFF_CASES,
        [],
      ),
    },
    {
      title: "სარეზერვო ასლი: JSON აღდგენა, CSV, შეხსენება",
      results: [
        ...runSuite((input: string) => JSON.stringify(parseCsv(input)), CSV_PARSE_CASES, []),
        ...runSuite((name: string) => BACKUP_CHECKS[name](), BACKUP_CASES, []),
      ],
    },
    { title: "Excel ფაილი (.xlsx): ჩაწერა და წაკითხვა", results: xlsxResults },
    {
      title: "რიცხვი სიტყვებით (1–1000)",
      results: runSuite(numberToGeorgianWords, VALID_CASES, INVALID_CASES),
    },
  ];

  const total = suites.reduce((sum, s) => sum + s.results.length, 0);
  const failed = suites.reduce(
    (sum, s) => sum + s.results.filter((r) => !r.pass).length,
    0,
  );

  return (
    <div className="flex flex-col gap-8">
      <Summary total={total} failed={failed} />
      {suites.map((suite) => (
        <SuiteTable key={suite.title} suite={suite} />
      ))}
    </div>
  );
}

function Summary({ total, failed }: { total: number; failed: number }) {
  const allPass = failed === 0;
  return (
    <p
      role="status"
      className={`rounded-lg px-4 py-3 font-medium text-white ${allPass ? "bg-green-600" : "bg-red-600"}`}
    >
      {allPass
        ? `✓ ყველა ტესტი წარმატებულია: ${total} / ${total}`
        : `✗ ჩავარდა ${failed} ტესტი ${total}-დან`}
    </p>
  );
}

function SuiteTable({ suite }: { suite: Suite }) {
  const passed = suite.results.filter((r) => r.pass).length;
  const allPass = passed === suite.results.length;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        <span className={allPass ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}>
          {allPass ? "✓" : "✗"}
        </span>{" "}
        {suite.title}: {passed} / {suite.results.length}
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/15 dark:border-white/20">
            <tr>
              <th className="py-2 pr-3"></th>
              <th className="py-2 pr-3">შეყვანა</th>
              <th className="py-2 pr-3">მოსალოდნელი</th>
              <th className="py-2">მიღებული</th>
            </tr>
          </thead>
          <tbody>
            {suite.results.map((r, i) => (
              <tr
                key={i}
                className={`border-b border-black/5 dark:border-white/10 ${r.pass ? "" : "bg-red-500/15"}`}
              >
                <td
                  className={`py-2 pr-3 font-bold ${r.pass ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                  aria-label={r.pass ? "passed" : "failed"}
                >
                  {r.pass ? "✓" : "✗"}
                </td>
                <td className="whitespace-pre py-2 pr-3 font-mono">{r.input}</td>
                <td className="py-2 pr-3">{r.expected}</td>
                <td className="py-2">{r.actual}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
