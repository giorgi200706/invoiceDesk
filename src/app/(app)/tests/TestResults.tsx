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
import { discountFromTotal, discountTetri, formatPct, formatTetri, invoiceNumber, lineIssue, lineTotalTetri, overLimit, parseDiscountPct, vatTetri } from "@/lib/invoice";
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
  LINE_ISSUE_CASES,
  LINE_TOTAL_CASES,
  OVER_LIMIT_CASES,
} from "@/lib/invoice.cases";
import { numberToGeorgianWords } from "@/lib/numberToGeorgianWords";
import { validateCode, validateCodeFree, validateEmail, validateIban, validatePhone, validateUnit } from "@/lib/validate";
import { CODE_CASES, CODE_FREE_CASES, EMAIL_CASES, IBAN_CASES, PHONE_CASES, UNIT_CASES } from "@/lib/validate.cases";

const verdict = (err: string) => (err ? "არასწორი" : "სწორი");
const asExpected = <T,>(cases: ReadonlyArray<readonly [T, boolean]>) =>
  cases.map(([v, ok]) => [v, ok ? "სწორი" : "არასწორი"] as const);
import { daysInMonth, formatDisplayDate, isValidIso } from "@/lib/calendar";
import { DISPLAY_CASES, MONTH_LENGTH_CASES, VALID_ISO_CASES } from "@/lib/calendar.cases";
import { STATS_ACTUAL, STATS_CASES } from "@/lib/stats.cases";
import { buildIndex, searchIndex } from "@/lib/search";
import { ROWS, SEARCH_CASES, rowFields } from "@/lib/search.cases";
import { DEMO_CASES, DEMO_CHECKS } from "@/lib/demoData.cases";
import { isLogoDataUrl, logoSize } from "@/lib/logo";
import { LOGO_CHECKS, LOGO_SIZE_CASES, LOGO_URL_CASES } from "@/lib/logo.cases";
import { formatQty } from "@/lib/formatQty";
import { FORMAT_QTY_CASES } from "@/lib/formatQty.cases";
import { OTHERS_CASES, othersResult, REMEMBER_CASES, rememberResult, UNIQUE_CASES, uniqueResult } from "@/lib/customers.cases";
import { SYNC_CASES, syncCaseResult } from "@/lib/syncStep.cases";
import { COUNTER_CASES, STORED_CASES, counterResult, parseStoredResult } from "@/lib/storedData.cases";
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
import Link from "next/link";
import { useEffect, useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { useDemoQuery } from "../../store";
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
    let stopped = false;
    (async () => {
      const done: Result[] = [];
      // One at a time: some checks are timed, and must not count the work of the others.
      for (const [name, expected] of XLSX_CASES) {
        const actual = await XLSX_CHECKS[name]().catch((e: Error) => `შეცდომა: ${e.message}`);
        if (stopped) return;
        done.push({ input: name, expected, actual, pass: actual === expected });
      }
      setResults(done);
    })();
    return () => {
      stopped = true;
    };
  }, []);
  return results;
}

export function TestsHeader() {
  const { t } = useT();
  const demo = useDemoQuery();
  return (
    <>
      <Link href={"/app/" + demo} className="text-sm text-slate-600 dark:text-slate-300 hover:underline">
        {t.testsPage.back}
      </Link>
      <h1 className="text-2xl font-semibold">{t.testsPage.title}</h1>
    </>
  );
}

export function TestResults() {
  const { t } = useT();
  const xlsxResults = useXlsxResults();
  const suites: Suite[] = [
    {
      title: t.testsPage.suites.amount,
      results: runSuite(amountToGeorgianWords, VALID_AMOUNT_CASES, INVALID_AMOUNT_CASES),
    },
    {
      title: t.testsPage.suites.decimal,
      results: runSuite(decimalToGeorgianWords, VALID_DECIMAL_CASES, INVALID_DECIMAL_CASES),
    },
    {
      title: t.testsPage.suites.lineTotal,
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
      title: t.testsPage.suites.formatQty,
      results: runSuite(formatQty, FORMAT_QTY_CASES, []),
    },
    {
      title: t.testsPage.suites.lineLimits,
      results: [
        ...runSuite(([q, p]: readonly [string, string]) => String(lineIssue(q, p)), LINE_ISSUE_CASES, []),
        ...runSuite((a: readonly number[]) => String(overLimit(...a)), OVER_LIMIT_CASES.map(([a, e]) => [a, String(e)] as const), []),
      ],
    },
    {
      title: t.testsPage.suites.detectLang,
      results: runSuite(
        (label: string) => detectLang(DETECT_LANG_CASES.find(([l]) => l === label)![1]),
        DETECT_LANG_CASES.map(([label, , want]) => [label, want] as const),
        [],
      ),
    },
    {
      title: t.testsPage.suites.layout,
      results: runSuite(
        (n: number) => layoutInvoice(n).pages.map((p) => `${p.from}+${p.rows}`).join(" | "),
        LAYOUT_CASES.map(([n, pages]) => [n, pages.map(([f, r]) => `${f}+${r}`).join(" | ")] as const),
        LAYOUT_INVALID,
      ),
    },
    {
      title: t.testsPage.suites.discount,
      results: runSuite(
        ([sub, pct]: readonly [number, number]) => formatTetri(discountTetri(sub, pct)),
        DISCOUNT_CASES,
        INVALID_DISCOUNT_CASES,
      ),
    },
    {
      title: t.testsPage.suites.discountFromTotal,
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
      title: t.testsPage.suites.vat,
      results: runSuite(
        ([amount, included]: readonly [number, boolean]) => formatTetri(vatTetri(amount, included)),
        VAT_CASES,
        INVALID_VAT_CASES,
      ),
    },
    {
      title: t.testsPage.suites.discountPct,
      results: runSuite((input: string) => String(parseDiscountPct(input)), PARSE_DISCOUNT_PCT_CASES, []),
    },
    {
      title: t.testsPage.suites.invoiceNumber,
      results: runSuite(
        ([d, n]: readonly [string, number]) => invoiceNumber(d, n),
        INVOICE_NUMBER_CASES,
        INVALID_INVOICE_NUMBER_CASES,
      ),
    },
    {
      title: t.testsPage.suites.email,
      results: runSuite((v: string) => verdict(validateEmail(v)), asExpected(EMAIL_CASES), []),
    },
    {
      title: t.testsPage.suites.iban,
      results: runSuite((v: string) => verdict(validateIban(v)), asExpected(IBAN_CASES), []),
    },
    {
      title: t.testsPage.suites.code,
      results: runSuite(
        ([v, k]: readonly [string, "company" | "person"]) => verdict(validateCode(v, k)),
        asExpected(CODE_CASES),
        [],
      ),
    },
    {
      title: t.testsPage.suites.phone,
      results: runSuite((v: string) => verdict(validatePhone(v)), asExpected(PHONE_CASES), []),
    },
    {
      title: t.testsPage.suites.customers,
      results: [...runSuite(rememberResult, REMEMBER_CASES, []), ...runSuite(othersResult, OTHERS_CASES, []), ...runSuite(uniqueResult, UNIQUE_CASES, [])],
    },
    {
      title: t.testsPage.suites.codeFreeUnit,
      results: [
        ...runSuite(([v, taken]: readonly [string, readonly string[]]) => String(validateCodeFree(v, taken) === ""), CODE_FREE_CASES.map(([i, ok]) => [i, String(ok)] as const), []),
        ...runSuite((v: string) => String(validateUnit(v) === ""), UNIT_CASES.map(([v, ok]) => [v, String(ok)] as const), []),
      ],
    },
    {
      title: t.testsPage.suites.sanitize,
      results: runSuite(sanitizeAmountInput, SANITIZE_CASES, []),
    },
    {
      title: t.testsPage.suites.calc,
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
      title: t.testsPage.suites.calendarDisplay,
      results: runSuite(
        ([iso, locale]: readonly [string, "ka" | "en" | "ru"]) => formatDisplayDate(iso, locale),
        DISPLAY_CASES.map(([iso, locale, out]) => [[iso, locale] as const, out] as const),
        [],
      ),
    },
    {
      title: t.testsPage.suites.calendarValid,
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
      title: t.testsPage.suites.stats,
      results: runSuite((id: string) => STATS_ACTUAL[id](), STATS_CASES, []),
    },
    {
      title: t.testsPage.suites.search,
      results: runSuite(
        (q: string) => searchIndex(searchIdx, q).map((m) => m.item.name).join(", ") || "∅",
        SEARCH_CASES.map(([q, names]) => [q, names.join(", ") || "∅"] as const),
        [],
      ),
    },
    {
      title: t.testsPage.suites.demo,
      results: runSuite((name: string) => DEMO_CHECKS[name](), DEMO_CASES, []),
    },
    {
      title: t.testsPage.suites.logo,
      results: [
        ...runSuite(([w, h]: readonly [number, number]) => JSON.stringify(logoSize(w, h)), LOGO_SIZE_CASES, []),
        ...runSuite((u: string) => String(isLogoDataUrl(u)), LOGO_URL_CASES.map(([u, ok]) => [u, String(ok)] as const), []),
        ...runSuite((name: string) => LOGO_CHECKS[name](), Object.keys(LOGO_CHECKS).map((k) => [k, "true"] as const), []),
      ],
    },
    {
      title: t.testsPage.suites.stored,
      results: [
        ...runSuite(parseStoredResult, STORED_CASES, []),
        ...runSuite(([c, f]: readonly [number, number]) => String(counterResult(c, f)), COUNTER_CASES.map(([c, f, e]) => [[c, f] as const, String(e)] as const), []),
      ],
    },
    {
      title: t.testsPage.suites.sync,
      results: runSuite(syncCaseResult, SYNC_CASES.map(([name, , step]) => [name, step] as const), []),
    },
    {
      title: t.testsPage.suites.latinToGeorgian,
      results: runSuite(latinToGeorgian, LATIN_TO_GEORGIAN_CASES, []),
    },
    {
      title: t.testsPage.suites.georgianToLatin,
      results: runSuite(georgianToLatin, GEORGIAN_TO_LATIN_CASES, []),
    },
    {
      title: t.testsPage.suites.diff,
      results: runSuite(
        ([checked, correct]: readonly [string, string]) => diffToMarkup(checked, correct),
        DIFF_CASES,
        [],
      ),
    },
    {
      title: t.testsPage.suites.backup,
      results: [
        ...runSuite((input: string) => JSON.stringify(parseCsv(input)), CSV_PARSE_CASES, []),
        ...runSuite((name: string) => BACKUP_CHECKS[name](), BACKUP_CASES, []),
      ],
    },
    { title: t.testsPage.suites.xlsx, results: xlsxResults },
    {
      title: t.testsPage.suites.number,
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
  const { t } = useT();
  const allPass = failed === 0;
  return (
    <p
      role="status"
      className={`rounded-lg px-4 py-3 font-medium text-white ${allPass ? "bg-green-700" : "bg-red-700"}`}
    >
      {allPass
        ? fmt(t.testsPage.allPass, { total })
        : fmt(t.testsPage.someFail, { failed, total })}
    </p>
  );
}

/** Georgian test data is marked as such, for screen readers; plain Latin cells are left alone. */
const ka = (s: string) => (/[\u10A0-\u10FF]/.test(s) ? "ka" : undefined);

function SuiteTable({ suite }: { suite: Suite }) {
  const { t } = useT();
  const passed = suite.results.filter((r) => r.pass).length;
  const allPass = passed === suite.results.length;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        <span className={allPass ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}>
          {allPass ? "✓" : "✗"}
        </span>{" "}
        {suite.title}: {passed} / {suite.results.length}
      </h2>
      <div
        // scrolls sideways inside its own box, so it must be reachable by keyboard
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={suite.title}
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/15 dark:border-white/20">
            <tr>
              <th className="py-2 pr-3"><span className="sr-only">{t.testsPage.colResult}</span></th>
              <th className="py-2 pr-3">{t.testsPage.colInput}</th>
              <th className="py-2 pr-3">{t.testsPage.colExpected}</th>
              <th className="py-2">{t.testsPage.colActual}</th>
            </tr>
          </thead>
          <tbody>
            {suite.results.map((r, i) => (
              <tr
                key={i}
                className={`border-b border-black/5 dark:border-white/10 ${r.pass ? "" : "bg-red-500/15"}`}
              >
                <td
                  className={`py-2 pr-3 font-bold ${r.pass ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}
                  aria-label={r.pass ? t.testsPage.passed : t.testsPage.failed}
                >
                  {r.pass ? "✓" : "✗"}
                </td>
                <td lang={ka(r.input)} className="whitespace-pre py-2 pr-3 font-mono">{r.input}</td>
                <td lang={ka(r.expected)} className="py-2 pr-3">{r.expected}</td>
                <td lang={ka(r.actual)} className="py-2">{r.actual}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
