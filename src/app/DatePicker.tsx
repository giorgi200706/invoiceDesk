"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ka } from "../i18n/dict.ka";
import { addDays, formatDisplayDate, isValidIso, MONTH_NAMES, monthGrid, parseIso, todayIso, toIso, WEEKDAY_SHORT, type CalLocale } from "../lib/calendar";

export type DatePickerLabels = {
  today: string;
  clear: string;
  prevMonth: string;
  nextMonth: string;
  month: string;
  year: string;
};

const DEFAULT_LABELS: DatePickerLabels = ka.datePicker;

type Props = {
  value: string;
  onChange: (iso: string) => void;
  locale?: CalLocale;
  clearable?: boolean;
  placeholder?: string;
  /** Applied to the trigger button. */
  className?: string;
  id?: string;
  "aria-label"?: string;
  min?: string;
  max?: string;
  labels?: Partial<DatePickerLabels>;
};

const MIN_YEAR = 1990;

const navBtn =
  "grid size-9 place-items-center rounded-lg text-zinc-700 hover:bg-zinc-200 active:bg-zinc-300 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:active:bg-zinc-600";
const selectCls =
  "min-h-9 min-w-0 rounded-lg border border-zinc-300 bg-white px-1.5 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100";

export function DatePicker({
  value,
  onChange,
  locale = "ka",
  clearable,
  placeholder = "",
  className,
  id,
  "aria-label": ariaLabel,
  min,
  max,
  labels,
}: Props) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const wrapRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [view, setView] = useState({ year: 2026, month0: 0 });
  const [focusIso, setFocusIso] = useState("");
  const shouldFocus = useRef(false);

  const today = todayIso();
  const selected = isValidIso(value) ? value : "";
  const inRange = useCallback((iso: string) => (!min || iso >= min) && (!max || iso <= max), [min, max]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        wrapRef.current?.querySelector<HTMLButtonElement>("button[data-trigger]")?.focus();
      }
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

  // Move DOM focus to the focused day after keyboard navigation / opening.
  useEffect(() => {
    if (!open || !shouldFocus.current) return;
    shouldFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`button[data-iso="${focusIso}"]`)?.focus();
  });

  const openPicker = () => {
    const base = selected || (inRange(today) ? today : min && today < min ? min : max && today > max ? max : today);
    const p = parseIso(base) ?? { year: 2026, month0: 0, day: 1 };
    setView({ year: p.year, month0: p.month0 });
    setFocusIso(base);
    // Popover is up to 18rem wide: open leftwards when there's no room on the right.
    const left = wrapRef.current?.getBoundingClientRect().left ?? 0;
    setAlignRight(left + 288 > window.innerWidth - 12);
    shouldFocus.current = true;
    setOpen(true);
  };

  const pick = (iso: string) => {
    if (!inRange(iso)) return;
    onChange(iso);
    close();
    wrapRef.current?.querySelector<HTMLButtonElement>("button[data-trigger]")?.focus();
  };

  const showMonth = (year: number, month0: number) => {
    let y = year;
    let m = month0;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setView({ year: y, month0: m });
    // Keep the roving focus inside the visible month.
    const day = Math.min(parseIso(focusIso)?.day ?? 1, new Date(Date.UTC(y, m + 1, 0)).getUTCDate());
    setFocusIso(toIso(y, m, day));
  };

  const moveFocus = (delta: number) => {
    let next = addDays(focusIso, delta);
    if (min && next < min) next = min;
    if (max && next > max) next = max;
    const p = parseIso(next);
    if (!p) return;
    setFocusIso(next);
    setView({ year: p.year, month0: p.month0 });
    shouldFocus.current = true;
  };

  const onGridKey = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in step) {
      e.preventDefault();
      moveFocus(step[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(focusIso);
    }
  };

  const cells = useMemo(() => monthGrid(view.year, view.month0), [view]);
  const maxYear = Number(today.slice(0, 4)) + 10;
  const years = useMemo(() => {
    const lo = Math.min(MIN_YEAR, view.year);
    const hi = Math.max(maxYear, view.year);
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  }, [view.year, maxYear]);

  const text = selected ? formatDisplayDate(selected, locale) : placeholder;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-trigger
        id={id}
        // the name contains the visible date (WCAG 2.5.3): "Date: 20 December 2026"
        aria-label={ariaLabel && text.trim() ? `${ariaLabel}: ${text}` : ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`${className ?? ""} flex items-center justify-between gap-2 text-left`}
        onClick={() => (open ? close() : openPicker())}
      >
        <span className={`truncate ${selected ? "" : "text-zinc-600 dark:text-zinc-400"}`}>{text || " "}</span>
        <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-zinc-600 dark:text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4.5" width="18" height="16" rx="2" />
          <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
        </svg>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel ?? `${L.month}, ${L.year}`}
          className={`absolute ${alignRight ? "right-0" : "left-0"} top-full z-50 mt-1 w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border border-zinc-300 bg-zinc-50 p-2 shadow-lg dark:border-zinc-600 dark:bg-zinc-900`}
        >
          <div className="mb-2 flex items-center gap-1">
            <button type="button" aria-label={L.prevMonth} className={navBtn} onClick={() => showMonth(view.year, view.month0 - 1)}>
              ‹
            </button>
            <select
              aria-label={L.month}
              className={`${selectCls} flex-1`}
              value={view.month0}
              onChange={(e) => showMonth(view.year, Number(e.target.value))}
            >
              {MONTH_NAMES[locale].map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
            <select
              aria-label={L.year}
              className={selectCls}
              value={view.year}
              onChange={(e) => showMonth(Number(e.target.value), view.month0)}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button type="button" aria-label={L.nextMonth} className={navBtn} onClick={() => showMonth(view.year, view.month0 + 1)}>
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs font-medium text-zinc-600 dark:text-zinc-400" aria-hidden="true">
            {WEEKDAY_SHORT[locale].map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>
          <div ref={gridRef} className="grid grid-cols-7 gap-0.5" onKeyDown={onGridKey}>
            {cells.map((iso, i) => {
              if (!iso) return <div key={`pad-${i}`} />;
              const isSel = iso === selected;
              const isToday = iso === today;
              const disabled = !inRange(iso);
              return (
                <button
                  key={iso}
                  type="button"
                  data-iso={iso}
                  disabled={disabled}
                  tabIndex={iso === focusIso ? 0 : -1}
                  aria-label={formatDisplayDate(iso, locale)}
                  aria-pressed={isSel}
                  onClick={() => pick(iso)}
                  onFocus={() => setFocusIso(iso)}
                  className={`grid h-9 place-items-center rounded-lg text-sm disabled:cursor-not-allowed disabled:opacity-30 ${
                    isSel
                      ? "bg-blue-600 font-semibold text-white"
                      : `text-zinc-900 hover:bg-zinc-200 dark:text-zinc-100 dark:hover:bg-zinc-700 ${isToday ? "ring-1 ring-inset ring-blue-600 dark:ring-blue-400" : ""}`
                  }`}
                >
                  {Number(iso.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!inRange(today)}
              className="min-h-9 rounded-lg px-3 text-sm font-medium text-blue-600 hover:bg-zinc-200 disabled:opacity-40 dark:text-blue-400 dark:hover:bg-zinc-700"
              onClick={() => pick(today)}
            >
              {L.today}
            </button>
            {clearable && (
              <button
                type="button"
                className="min-h-9 rounded-lg px-3 text-sm text-zinc-700 hover:bg-zinc-200 dark:text-zinc-300 dark:hover:bg-zinc-700"
                onClick={() => {
                  onChange("");
                  close();
                  wrapRef.current?.querySelector<HTMLButtonElement>("button[data-trigger]")?.focus();
                }}
              >
                {L.clear}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
