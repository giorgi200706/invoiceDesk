"use client";

import { useState } from "react";
import {
  MAX_AMOUNT_LARI,
  amountToGeorgianWords,
  parseAmount,
  sanitizeAmountInput,
} from "@/lib/amountToGeorgianWords";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { NumberInput } from "./NumberInput";

export function AmountToWords() {
  const { t } = useT();
  const [value, setValue] = useState("");

  const trimmed = value.trim();
  const valid = parseAmount(trimmed) !== null;

  return (
    <div className="flex w-full flex-col gap-4">
      <label htmlFor="amount" className="text-sm font-medium">
        {fmt(t.words.amountLabel, { max: MAX_AMOUNT_LARI })}
      </label>
      {/* type="text": type="number" rejects "," in some browsers */}
      <NumberInput
        id="amount"
        type="text"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(sanitizeAmountInput(e.target.value))}
        placeholder={t.words.placeholder}
        autoFocus
        className="rounded-lg border border-black/15 bg-transparent px-4 py-3 text-lg outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/60"
      />
      <output
        htmlFor="amount"
        aria-live="polite"
        className="min-h-14 rounded-lg bg-black/5 px-4 py-3 text-xl dark:bg-white/10"
      >
        {trimmed === "" ? (
          <span className="text-slate-600 dark:text-slate-300">{t.words.resultHere}</span>
        ) : valid ? (
          <span lang="ka">{amountToGeorgianWords(trimmed)}</span>
        ) : (
          <span className="text-red-700 dark:text-red-400">
            {fmt(t.words.invalid, { max: MAX_AMOUNT_LARI })}
          </span>
        )}
      </output>
    </div>
  );
}
