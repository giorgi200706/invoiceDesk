"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { latinToGeorgian } from "@/lib/georgianLayout";
import { useT } from "../../i18n/LanguageProvider";
import { useGeorgianMode } from "../GeorgianMode";
import { toggleTheme } from "../theme/ThemeToggle";
import { downloadBackup } from "../Backup";
import { openDemo, useData, useDemoQuery } from "../store";
import { go, openInvoice, type Tab } from "./nav";

export type PaletteLabels = {
  placeholder: string;
  title: string;
  actions: string;
  invoices: string;
  customers: string;
  products: string;
  empty: string;
  newInvoice: string;
  dashboard: string;
  list: string;
  customersTab: string;
  productsTab: string;
  me: string;
  words: string;
  tests: string;
  toggleTheme: string;
  toggleGeorgian: string;
  loadDemo: string;
  downloadBackup: string;
  /** Appended to hint rows, e.g. "↑↓ · Enter · Esc" */
  hints: string;
};

// ---- open state (tiny shared store) ----
let isOpen = false;
const subs = new Set<() => void>();
function setOpen(v: boolean) {
  if (isOpen === v) return;
  isOpen = v;
  subs.forEach((f) => f());
}
export const openPalette = () => setOpen(true);
export const closePalette = () => setOpen(false);
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/** "⌘K" on Mac, "Ctrl K" elsewhere (null on the server / before mount). */
export function usePaletteShortcut(): string {
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => false,
  );
  return mac ? "⌘K" : "Ctrl K";
}

type Item = { id: string; label: string; hint?: string; icon?: ReactNode; keys: string; run: () => void };

function norm(s: string) {
  return s.toLowerCase().normalize("NFC");
}

/** Every query word must be a substring of the haystack; Latin typing is also tried as Georgian. */
function matches(hay: string, q: string): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const h = norm(hay);
  const alt = words.map((w) => latinToGeorgian(w));
  return words.every((w, i) => h.includes(w) || h.includes(alt[i]));
}

const MAX = 8;

export function CommandPalette({ labels: labelsProp }: { labels?: PaletteLabels }) {
  const { t } = useT();
  const labels = labelsProp ?? t.palette;
  const open = useSyncExternalStore(subscribe, () => isOpen, () => false);
  const shortcut = usePaletteShortcut();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!isOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;
  return <PaletteDialog labels={labels} shortcut={shortcut} />;
}

function PaletteDialog({ labels, shortcut }: { labels: PaletteLabels; shortcut: string }) {
  const router = useRouter();
  const data = useData();
  const demo = useDemoQuery();
  const { georgian, setGeorgian } = useGeorgianMode();
  const { t } = useT();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const uid = useId();

  // focus input, restore focus on close, lock page scroll
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  const sections = useMemo(() => {
    const act = (tab: Tab, label: string, key?: string): Item => ({
      id: "a-" + tab, label, hint: key, keys: label, run: () => go(tab),
    });
    const actions: Item[] = [
      act("new", labels.newInvoice, "N"),
      act("dashboard", labels.dashboard, "D"),
      act("list", labels.list, "I"),
      act("customers", labels.customersTab, "C"),
      act("products", labels.productsTab, "P"),
      act("me", labels.me),
      { id: "a-words", label: labels.words, keys: labels.words, run: () => router.push("/words" + demo) },
      { id: "a-tests", label: labels.tests, keys: labels.tests, run: () => router.push("/tests" + demo) },
      { id: "a-theme", label: labels.toggleTheme, keys: labels.toggleTheme + " dark light theme", run: toggleTheme },
      {
        id: "a-ka", label: labels.toggleGeorgian, hint: georgian ? t.keyboard.on : t.keyboard.off,
        keys: labels.toggleGeorgian + " ქა EN keyboard", run: () => setGeorgian(!georgian),
      },
      ...(data ? [{ id: "a-backup", label: labels.downloadBackup, keys: labels.downloadBackup + " backup export", run: () => downloadBackup(data) }] : []),
      {
        id: "a-demo", label: labels.loadDemo, keys: labels.loadDemo + " demo test data",
        run: openDemo,
      },
    ];
    const out: { title: string; items: Item[] }[] = [];
    const a = actions.filter((i) => matches(i.keys, query)).slice(0, MAX);
    if (a.length) out.push({ title: labels.actions, items: a });
    if (data && query.trim()) {
      const inv = data.invoices
        .filter((i) => matches(`${i.number} ${i.buyer.name}`, query))
        .slice(0, MAX)
        .map((i): Item => ({
          id: "i-" + i.number, label: `${i.number} · ${i.buyer.name}`, hint: i.date,
          keys: "", run: () => openInvoice(i.number),
        }));
      const cus = data.customers
        .filter((c) => matches(`${c.name} ${c.code}`, query))
        .slice(0, MAX)
        .map((c): Item => ({ id: "c-" + c.id, label: c.name, hint: c.code, keys: "", run: () => go("customers") }));
      const prod = data.products
        .filter((p) => matches(p.name, query))
        .slice(0, MAX)
        .map((p): Item => ({ id: "p-" + p.id, label: p.name, hint: p.price, keys: "", run: () => go("products") }));
      if (inv.length) out.push({ title: labels.invoices, items: inv });
      if (cus.length) out.push({ title: labels.customers, items: cus });
      if (prod.length) out.push({ title: labels.products, items: prod });
    }
    return out;
  }, [query, data, labels, georgian, setGeorgian, router, t, demo]);

  const flat = sections.flatMap((s) => s.items);
  const idx = Math.min(active, Math.max(flat.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [idx]);

  function run(item: Item | undefined) {
    if (!item) return;
    closePalette();
    item.run();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      closePalette();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(flat.length ? (idx + 1) % flat.length : 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(flat.length ? (idx - 1 + flat.length) % flat.length : 0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(flat[idx]);
    } else if (e.key === "Tab") {
      // focus trap: the input is the only tab stop inside the dialog
      e.preventDefault();
      inputRef.current?.focus();
    }
  }

  let n = -1;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/50 px-4 pt-[12vh] backdrop-blur-sm print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closePalette();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={labels.title}
        onKeyDown={onKeyDown}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 dark:border-slate-800">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-slate-500">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls={uid + "-list"}
            aria-activedescendant={flat[idx] ? `${uid}-${idx}` : undefined}
            aria-autocomplete="list"
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
            autoComplete="off"
            spellCheck={false}
            className="h-12 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
          <kbd className="shrink-0 rounded border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600 dark:border-slate-700 dark:text-slate-400">{shortcut}</kbd>
        </div>
        <div ref={listRef} id={uid + "-list"} role="listbox" aria-label={labels.title} className="max-h-[50vh] overflow-y-auto p-2">
          {flat.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-slate-600 dark:text-slate-400">{labels.empty}</p>
          )}
          {sections.map((s) => (
            <div key={s.title} role="group" aria-label={s.title}>
              <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{s.title}</div>
              {s.items.map((it) => {
                const i = ++n;
                const sel = i === idx;
                return (
                  <div
                    key={it.id}
                    id={`${uid}-${i}`}
                    data-idx={i}
                    role="option"
                    aria-selected={sel}
                    onMouseMove={() => setActive(i)}
                    onClick={() => run(it)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
                      sel
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200"
                        : "text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <span className="truncate">{it.label}</span>
                    {it.hint && (
                      <kbd className="shrink-0 rounded border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600 dark:border-slate-700 dark:text-slate-400">{it.hint}</kbd>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="hidden border-t border-slate-200 px-4 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400 sm:block">{labels.hints}</div>
      </div>
    </div>
  );
}
