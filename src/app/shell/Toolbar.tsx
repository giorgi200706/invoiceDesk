"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useT } from "../../i18n/LanguageProvider";
import { LANDING_PATH } from "@/lib/site";
import { useDemoQuery } from "../store";
import { openPalette, usePaletteShortcut } from "./CommandPalette";
import { go, useRoute, type Tab } from "./nav";

export type ToolbarLabels = {
  nav: string;
  newInvoice: string;
  dashboard: string;
  list: string;
  customers: string;
  products: string;
  me: string;
  words: string;
  tests: string;
  about: string;
  commands: string;
  collapse: string;
  expand: string;
  more: string;
};

// ---- collapsed state shared by Toolbar and ShellFrame ----
const RAIL_KEY = "kvitari-rail";
const railSubs = new Set<() => void>();
const railSubscribe = (f: () => void) => {
  railSubs.add(f);
  window.addEventListener("storage", f);
  return () => {
    railSubs.delete(f);
    window.removeEventListener("storage", f);
  };
};
const getCollapsedRaw = () => {
  try {
    return localStorage.getItem(RAIL_KEY) !== "0"; // narrow unless the user widened it
  } catch {
    return true;
  }
};
// Server snapshot is collapsed (narrow); users with an expanded rail see it widen right after hydration.
function useCollapsed(): [boolean, (v: boolean) => void] {
  const c = useSyncExternalStore(railSubscribe, getCollapsedRaw, () => true);
  const set = (v: boolean) => {
    try {
      localStorage.setItem(RAIL_KEY, v ? "1" : "0");
    } catch {}
    railSubs.forEach((f) => f());
  };
  return [c, set];
}

// ---- icons ----
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="shrink-0">
      {children}
    </svg>
  );
}
const I = {
  plus: <Svg><path d="M12 5v14M5 12h14" /></Svg>,
  dashboard: <Svg><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></Svg>,
  list: <Svg><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h7" /></Svg>,
  customers: <Svg><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.5 14.9c1.6.8 2.7 2.4 3 5.1" /></Svg>,
  products: <Svg><path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></Svg>,
  me: <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5" /></Svg>,
  words: <Svg><path d="M4 7h16M4 12h10M4 17h6" /><path d="m15 16 2 2 4-4" /></Svg>,
  tests: <Svg><path d="M9 3h6M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3" /><path d="M7.5 15h9" /></Svg>,
  about: <Svg><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Svg>,
  cmd: <Svg><path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z" /></Svg>,
  chevL: <Svg><path d="m14 7-5 5 5 5" /></Svg>,
  chevR: <Svg><path d="m10 7 5 5-5 5" /></Svg>,
  more: <Svg><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></Svg>,
};

type Item = { id: string; label: string; icon: ReactNode; key?: string; tab?: Tab; href?: string; onClick?: () => void };

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

function Badge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="absolute right-1 top-1 min-w-4 rounded-full bg-blue-600 px-1 text-center text-[10px] font-semibold leading-4 text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function RailItem({
  item, collapsed, active, count, primary,
}: { item: Item; collapsed: boolean; active: boolean; count?: number; primary?: boolean }) {
  const tipId = useId();
  const cls = `group relative flex h-11 items-center gap-3 rounded-xl [@media(max-height:660px)]:h-9 px-[13px] text-sm font-medium transition-colors ${focusRing} ${
    primary
      ? "bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-blue-600/25 hover:brightness-110"
      : active
        ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200"
        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
  }`;
  const inner = (
    <>
      {active && !primary && <span aria-hidden="true" className="absolute -left-2 top-2 h-7 w-1 rounded-r bg-blue-600 dark:bg-blue-400" />}
      {item.icon}
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && item.key && <kbd className="ml-auto text-[10px]">{item.key}</kbd>}
      <Badge n={count} />
      {collapsed && (
        <span
          id={tipId}
          role="tooltip"
          className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity delay-0 group-hover:opacity-100 group-hover:delay-500 group-focus-visible:opacity-100 group-focus-visible:delay-300 dark:bg-slate-100 dark:text-slate-900"
        >
          {item.label}
          {item.key ? ` · ${item.key}` : ""}
        </span>
      )}
    </>
  );
  const common = { className: cls, "aria-describedby": collapsed ? tipId : undefined, "aria-label": collapsed ? item.label : undefined };
  if (item.href)
    return <Link href={item.href} aria-current={active ? "page" : undefined} {...common}>{inner}</Link>;
  return (
    <button type="button" onClick={item.onClick} aria-current={active ? "page" : undefined} {...common}>
      {inner}
    </button>
  );
}

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.matches("input:not([type=radio]), textarea, select") || el.isContentEditable;
}

export function Toolbar({
  labels: labelsProp,
  counts,
}: {
  labels?: ToolbarLabels;
  counts?: Partial<Record<Tab, number>>;
}) {
  const { t, lang } = useT();
  const labels = labelsProp ?? t.toolbar;
  const { tab } = useRoute();
  const demo = useDemoQuery();
  const path = usePathname().replace(/\/$/, "");
  const [collapsed, setCollapsed] = useCollapsed();
  const shortcut = usePaletteShortcut();
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const keys: Record<string, Tab> = { n: "new", d: "dashboard", i: "list", c: "customers", p: "products" };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat || isTyping(e.target)) return;
      const t = keys[e.key.toLowerCase()];
      if (t) {
        e.preventDefault();
        go(t);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!more) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !moreRef.current?.contains(e.target as Node)) setMore(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [more]);

  const mk = (tabId: Tab, label: string, icon: ReactNode, key?: string): Item => ({ id: tabId, tab: tabId, label, icon, key, onClick: () => go(tabId) });
  const create = mk("new", labels.newInvoice, I.plus, "N");
  const main = [
    mk("dashboard", labels.dashboard, I.dashboard, "D"),
    mk("list", labels.list, I.list, "I"),
    mk("customers", labels.customers, I.customers, "C"),
    mk("products", labels.products, I.products, "P"),
  ];
  const bottom: Item[] = [
    mk("me", labels.me, I.me),
    { id: "words", label: labels.words, icon: I.words, href: "/words" + demo },
    { id: "tests", label: labels.tests, icon: I.tests, href: "/tests" + demo },
    { id: "about", label: labels.about, icon: I.about, href: LANDING_PATH[lang] },
    { id: "cmd", label: labels.commands, icon: I.cmd, key: shortcut, onClick: openPalette },
  ];
  const inMore = [main[3], ...bottom]; // phones
  const toggle: Item = {
    id: "toggle",
    label: collapsed ? labels.expand : labels.collapse,
    icon: collapsed ? I.chevR : I.chevL,
    onClick: () => setCollapsed(!collapsed),
  };

  const isActive = (i: Item) => (i.tab ? path === "/app" && i.tab === tab : i.href?.split("?")[0] === path);
  const w = collapsed ? "w-16" : "w-52";

  const tabCls = (on: boolean) =>
    `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium ${focusRing} ${
      on ? "text-blue-600 dark:text-blue-300" : "text-slate-600 dark:text-slate-400"
    }`;
  const phone = (i: Item) => (
    <button
      key={i.id}
      type="button"
      onClick={i.onClick}
      aria-current={isActive(i) ? "page" : undefined}
      className={tabCls(isActive(i))}
    >
      {i.icon}
      <span className="max-w-full truncate">{i.label}</span>
      {counts?.[i.tab!] ? <Badge n={counts[i.tab!]} /> : null}
    </button>
  );

  return (
    <>
      {/* Desktop rail */}
      <nav
        aria-label={labels.nav}
        className={`fixed bottom-0 left-0 top-14 z-20 hidden flex-col justify-between border-r border-slate-200/80 bg-white/80 px-2 py-3 backdrop-blur-md transition-[width] duration-200 motion-reduce:transition-none dark:border-slate-800/80 dark:bg-slate-950/80 md:flex print:hidden ${w}`}
      >
        <div className="flex flex-col gap-1.5">
          <RailItem item={create} collapsed={collapsed} active={isActive(create)} primary />
          <div className="my-1" />
          {main.map((i) => (
            <RailItem key={i.id} item={i} collapsed={collapsed} active={isActive(i)} count={counts?.[i.tab!]} />
          ))}
        </div>
        <div className="flex flex-col gap-1.5 border-t border-slate-200/80 pt-3 dark:border-slate-800/80">
          {bottom.map((i) => (
            <RailItem key={i.id} item={i} collapsed={collapsed} active={isActive(i)} count={i.tab ? counts?.[i.tab] : undefined} />
          ))}
          <RailItem item={toggle} collapsed={collapsed} active={false} />
        </div>
      </nav>

      {/* Phone bottom bar */}
      <nav
        aria-label={labels.nav}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90 md:hidden print:hidden"
      >
        <div className="flex h-14 items-stretch">
          {phone(main[0])}
          {phone(main[1])}
          <div className="relative flex w-10 shrink-0 justify-center">
            <button
              type="button"
              onClick={create.onClick}
              aria-label={labels.newInvoice}
              aria-current={isActive(create) ? "page" : undefined}
              className={`absolute -top-5 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-600/30 ring-4 ring-white dark:ring-slate-950 ${focusRing}`}
            >
              {I.plus}
            </button>
          </div>
          {phone(main[2])}
          {/* "More" is a tab of its own, not a button floating over the bar. Products is in it: two equal tabs on each side keep "+" in the middle. */}
          <div ref={moreRef} className="relative flex min-w-0 flex-1">
            <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className={tabCls(more || inMore.some(isActive))}>
              {I.more}
              <span className="max-w-full truncate">{labels.more}</span>
            </button>
            {more && (
              <ul className="absolute bottom-full right-1 mb-2 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                {inMore.map((i) => {
                  const c = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-100 aria-[current]:bg-blue-50 aria-[current]:text-blue-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:aria-[current]:bg-blue-500/15 dark:aria-[current]:text-blue-200";
                  return (
                    <li key={i.id}>
                      {i.href ? (
                        <Link href={i.href} aria-current={isActive(i) ? "page" : undefined} className={c} onClick={() => setMore(false)}>{i.icon}{i.label}</Link>
                      ) : (
                        <button type="button" aria-current={isActive(i) ? "page" : undefined} className={c} onClick={() => { setMore(false); i.onClick?.(); }}>{i.icon}{i.label}</button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </nav>
    </>
  );
}

/** Page content wrapper: leaves room for the rail (md+) and the bottom bar (phones). */
export function ShellFrame({ children }: { children: ReactNode }) {
  const [collapsed] = useCollapsed();
  return (
    <div
      className={`flex-1 pb-20 transition-[padding] duration-200 motion-reduce:transition-none md:pb-0 print:p-0 ${
        collapsed ? "md:pl-16" : "md:pl-52"
      }`}
    >
      {children}
    </div>
  );
}
