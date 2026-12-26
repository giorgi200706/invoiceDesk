"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { evaluateExpression, formatCalcResult } from "../lib/calc";
import { useT } from "../i18n/LanguageProvider";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** Max decimals of the inserted result (default 2). */
  decimals?: number;
};

// Standard calculator layout, row by row. "⌫" and "C" are handled specially.
// `name` is the key of the aria-label in the dictionary (t.numberPad).
type PadName = "clear" | "lparen" | "rparen" | "divide" | "multiply" | "subtract" | "add" | "comma" | "backspace" | "equals";
const KEYS: ReadonlyArray<{ k: string; name?: PadName }> = [
  { k: "C", name: "clear" }, { k: "(", name: "lparen" }, { k: ")", name: "rparen" }, { k: "÷", name: "divide" },
  { k: "7" }, { k: "8" }, { k: "9" }, { k: "×", name: "multiply" },
  { k: "4" }, { k: "5" }, { k: "6" }, { k: "−", name: "subtract" },
  { k: "1" }, { k: "2" }, { k: "3" }, { k: "+", name: "add" },
  { k: "0" }, { k: ",", name: "comma" }, { k: "⌫", name: "backspace" }, { k: "=", name: "equals" },
];

const btn =
  "h-8 pointer-coarse:h-10 rounded-md border border-zinc-300 bg-white text-sm font-medium text-zinc-900 active:bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:active:bg-zinc-700";

export function NumberInput({ value, onChange, decimals = 2, className, onFocus, onKeyDown, inputMode, ...rest }: Props) {
  const { t } = useT();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [expr, setExpr] = useState("");
  const [error, setError] = useState(false);
  const fresh = useRef(false); // nothing pressed or typed since the pad opened: the first digit replaces the old value
  const justFocused = useRef(false);
  const [coarse, setCoarse] = useState(false);
  const [alignRight, setAlignRight] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const openPad = () => {
    if (!open) {
      setExpr(value);
      setError(false);
      fresh.current = true;
      // Pad is 13.5rem wide: open leftwards when there's no room on the right.
      const left = wrapRef.current?.getBoundingClientRect().left ?? 0;
      setAlignRight(left + 216 > window.innerWidth - 12);
      setOpen(true);
    }
  };

  const evaluated = evaluateExpression(expr);
  const preview = evaluated === null ? null : formatCalcResult(evaluated, decimals);

  const commit = (v: string) =>
    onChange({ target: { value: v }, currentTarget: { value: v } } as unknown as React.ChangeEvent<HTMLInputElement>);

  const press = (k: string) => {
    let next = expr;
    if (k === "C") next = "";
    else if (k === "⌫") next = expr.slice(0, -1);
    else if (k === "=") {
      if (preview === null) return setError(true);
      next = preview;
    } else next = (fresh.current && /[\d,(]/.test(k) ? "" : expr) + k;
    fresh.current = false;
    setError(false);
    setExpr(next);
    // The field follows every key, so closing the pad without "Insert" loses nothing. Half an expression ("12+") keeps the last result.
    const v = evaluateExpression(next);
    const result = next === "" ? "" : v === null ? null : formatCalcResult(v, decimals);
    if (result !== null) commit(result);
  };

  const insert = () => {
    if (preview === null) {
      setError(true);
      return;
    }
    commit(preview);
    close();
  };

  // Keep the pad in sync when the user types directly into the field.
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e);
    fresh.current = false;
    if (open) setExpr(e.target.value);
  };

  return (
    <div ref={wrapRef} className="relative">
      <input
        {...rest}
        ref={inputRef}
        value={value}
        onChange={handleChange}
        className={className}
        inputMode={coarse ? "none" : (inputMode ?? "decimal")}
        onFocus={(e) => {
          openPad();
          e.currentTarget.select(); // typing replaces the old value ("1" → "5", not "15")
          justFocused.current = true;
          onFocus?.(e);
        }}
        onClick={(e) => {
          openPad();
          if (justFocused.current) e.currentTarget.select(); // the click that gave focus put the caret back; the next one may place it
          justFocused.current = false;
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.key === "Tab") close();
        }}
      />
      {open && (
        <div
          role="dialog"
          aria-label={t.numberPad.dialog}
          onMouseDown={(e) => e.preventDefault()}
          className={`absolute ${alignRight ? "right-0" : "left-0"} top-full z-50 mt-1 w-[min(13.5rem,calc(100vw-1.5rem))] rounded-lg border border-zinc-300 bg-zinc-50 p-1.5 shadow-lg dark:border-zinc-600 dark:bg-zinc-900`}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              insert();
            }
          }}
        >
          <div className="mb-1.5 rounded-md bg-white px-2 py-1 text-right dark:bg-zinc-800">
            <div className="min-h-5 break-all text-xs text-zinc-600 dark:text-zinc-300" aria-label={t.numberPad.expression}>
              {expr || "0"}
            </div>
            <div className="min-h-5 text-sm font-semibold text-zinc-900 dark:text-zinc-100" aria-live="polite">
              {preview !== null ? `= ${preview}` : ""}
            </div>
            {error && (
              <div role="alert" className="text-sm text-red-700 dark:text-red-400">
                {t.numberPad.invalid}
              </div>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {KEYS.map(({ k, name }) => (
              <button key={k} type="button" aria-label={name ? t.numberPad[name] : undefined} className={btn} onClick={() => press(k)}>
                {k}
              </button>
            ))}
            <button
              type="button"
              className="col-span-4 h-8 pointer-coarse:h-10 rounded-md bg-blue-600 text-sm font-semibold text-white active:bg-blue-700"
              onClick={insert}
            >
              {t.numberPad.insert}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
