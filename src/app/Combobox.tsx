"use client";

import { useId, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";
import { buildIndex, normalizeSpace, searchIndex, type Match } from "../lib/search";
import { latinToGeorgian } from "../lib/georgianLayout";
import { useT } from "../i18n/LanguageProvider";
import { useGeorgianMode } from "./GeorgianMode";

export type ComboboxProps<T> = {
  items: T[];
  getKey: (item: T) => string;
  /** First field = main label; the others are shown dimmed on the right (code, unit, price...). */
  fields: (item: T) => string[];
  value: T | null;
  onSelect: (item: T | null) => void;
  placeholder?: string;
  /** Applied to the input so it matches the other inputs. */
  className?: string;
  id?: string;
  "aria-label"?: string;
  renderItem?: (item: T, match: Match<T>) => ReactNode;
  emptyText?: string;
  footer?: ReactNode;
  allowClear?: boolean;
  clearLabel?: string;
  invalid?: boolean;
};

const LIMIT = 8;
// Popover width used to decide whether to open leftwards (see DatePicker).
const POPOVER_PX = 352;

function Highlight({ text, match, active, hot }: { text: string; match: Match<unknown>; active: boolean; hot: boolean }) {
  if (!active || match.length === 0) return <>{text}</>;
  const { start, length } = match;
  return (
    <>
      {text.slice(0, start)}
      <mark className={`rounded-sm px-0 text-inherit ${hot ? "bg-white/30 underline" : "bg-blue-100 dark:bg-blue-500/30"}`}>{text.slice(start, start + length)}</mark>
      {text.slice(start + length)}
    </>
  );
}

export function Combobox<T>({
  items,
  getKey,
  fields,
  value,
  onSelect,
  placeholder,
  className = "",
  id,
  "aria-label": ariaLabel,
  renderItem,
  emptyText: emptyProp,
  footer,
  allowClear,
  clearLabel: clearProp,
  invalid,
}: ComboboxProps<T>) {
  const { georgian } = useGeorgianMode();
  const { t } = useT();
  const emptyText = emptyProp ?? t.combobox.empty;
  const clearLabel = clearProp ?? t.combobox.clear;
  const uid = useId();
  const listId = `${uid}-list`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  // null = not editing (input shows the selected label).
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [alignRight, setAlignRight] = useState(false);

  // Rebuilt only when the item list changes; `fields` is assumed stable in meaning.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const index = useMemo(() => buildIndex(items, fields), [items]);
  const label = value ? (fields(value)[0] ?? "") : "";
  const found = useMemo(() => searchIndex(index, query ?? "", LIMIT + 1), [index, query]); // one extra: are there more?
  const results = found.slice(0, LIMIT);

  const activeIdx = results.length ? Math.min(active, results.length - 1) : -1;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const openList = () => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) setAlignRight(rect.left + POPOVER_PX > window.innerWidth - 12 && rect.right >= POPOVER_PX);
    if (!open) {
      const k = value ? getKey(value) : null;
      const at = k === null ? -1 : searchIndex(index, "", LIMIT).findIndex((m) => getKey(m.item) === k);
      setActive(at > 0 ? at : 0);
    }
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setQuery(null);
  };

  const choose = (m: Match<T>) => {
    onSelect(m.item);
    close();
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    if (georgian) {
      // Letters only: digits and punctuation map to themselves, so ID numbers stay searchable.
      const converted = latinToGeorgian(el.value);
      if (converted !== el.value) {
        const { selectionStart, selectionEnd } = el;
        el.value = converted;
        try {
          if (selectionStart !== null && selectionEnd !== null) el.setSelectionRange(selectionStart, selectionEnd);
        } catch {}
      }
    }
    setQuery(el.value);
    setActive(0);
    setOpen(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const n = results.length;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        if (!open) {
          openList();
          return;
        }
        if (n) setActive((activeIdx + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
        break;
      }
      case "Enter":
        if (open) {
          e.preventDefault();
          if (activeIdx >= 0) choose(results[activeIdx]);
        }
        break;
      case "Tab":
        // Only commit when the user actually typed; a plain Tab-through keeps the value.
        if (open && query !== null && activeIdx >= 0) choose(results[activeIdx]);
        break;
      case "Escape":
        if (open || query !== null) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        break;
    }
  };

  const onBlur = () => {
    // Free text is never kept: empty field with allowClear clears, anything else reverts.
    if (allowClear && value && query !== null && normalizeSpace(query) === "") onSelect(null);
    close();
  };

  const showClear = allowClear && !!value && query === null;

  return (
    <div ref={wrapRef} className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && activeIdx >= 0 ? optionId(activeIdx) : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query ?? label}
        onChange={onChange}
        onFocus={openList}
        onClick={() => !open && openList()}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={`${className} ${showClear ? "pr-8" : ""} ${invalid ? "border-red-500 focus:border-red-500 focus:ring-red-500 dark:border-red-400" : ""}`}
      />
      {showClear && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={clearLabel}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onSelect(null);
            inputRef.current?.focus();
          }}
          className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-700"
        >
          ×
        </button>
      )}
      {open && (
        <div
          // Keep focus in the input when clicking options / footer.
          onMouseDown={(e) => e.preventDefault()}
          className={`absolute ${alignRight ? "right-0" : "left-0"} top-full z-50 mt-1 w-max min-w-full max-w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-zinc-300 bg-zinc-50 shadow-lg dark:border-zinc-600 dark:bg-zinc-900`}
        >
          <ul id={listId} role="listbox" aria-label={ariaLabel} className="max-h-72 overflow-auto p-1">
            {results.map((m, i) => {
              const isActive = i === activeIdx;
              const isSelected = !!value && getKey(m.item) === getKey(value);
              const parts = fields(m.item).map(normalizeSpace);
              return (
                <li
                  key={getKey(m.item)}
                  id={optionId(i)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(m)}
                  ref={(el) => {
                    if (el && isActive) el.scrollIntoView?.({ block: "nearest" });
                  }}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-sm ${
                    isActive ? "bg-blue-600 text-white" : "text-zinc-900 dark:text-zinc-100"
                  } ${isSelected && !isActive ? "font-medium" : ""}`}
                >
                  {renderItem ? (
                    renderItem(m.item, m)
                  ) : (
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate">
                        <Highlight text={parts[0] ?? ""} match={m} active={m.field === 0} hot={isActive} />
                      </span>
                      <span className={`shrink-0 text-xs ${isActive ? "text-white" : "text-zinc-600 dark:text-zinc-400"}`}>
                        {parts.slice(1).map((p, j) =>
                          p ? (
                            <span key={j} className={j > 0 ? "ml-2" : undefined}>
                              <Highlight text={p} match={m} active={m.field === j + 1} hot={isActive} />
                            </span>
                          ) : null,
                        )}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
            {results.length === 0 && (
              <li role="presentation" className="px-2.5 py-2 text-sm text-zinc-600 dark:text-zinc-400">
                {emptyText}
              </li>
            )}
            {found.length > LIMIT && (
              <li role="presentation" className="px-2.5 py-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                {t.combobox.more}
              </li>
            )}
          </ul>
          {footer && <div className="border-t border-zinc-200 p-1 text-sm dark:border-zinc-700">{footer}</div>}
        </div>
      )}
    </div>
  );
}
