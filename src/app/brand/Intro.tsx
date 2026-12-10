"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "../../i18n/LanguageProvider";
import { LogoMark } from "./Logo";

const KEY = "kvitari-intro-seen";
let decided: boolean | null = null;

// Decided once on the client; server snapshot is false so nothing renders on the server.
function shouldPlay(): boolean {
  if (decided === null) {
    try {
      decided =
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        !sessionStorage.getItem(KEY);
    } catch {
      decided = false;
    }
  }
  return decided;
}
const noopSubscribe = () => () => {};

type Props = { name?: string; tagline?: string };

export function Intro({ name = "Invoice Desk", tagline }: Props) {
  const { t } = useT();
  const line = tagline ?? t.tagline;
  const play = useSyncExternalStore(noopSubscribe, shouldPlay, () => false);
  const [phase, setPhase] = useState<"in" | "out" | "gone">("in");

  useEffect(() => {
    if (!play) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    const skip = () => setPhase((p) => (p === "in" ? "out" : p));
    const t1 = setTimeout(skip, 1400);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      clearTimeout(t1);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [play]);

  useEffect(() => {
    if (phase !== "out") return;
    const t = setTimeout(() => setPhase("gone"), 350);
    return () => clearTimeout(t);
  }, [phase]);

  if (!play || phase === "gone") return null;

  return (
    <div
      aria-hidden="true"
      className={`kv-intro fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-white dark:bg-slate-950 print:hidden ${
        phase === "out" ? "kv-intro-out" : ""
      }`}
    >
      <div className="kv-intro-mark">
        <LogoMark size={88} />
      </div>
      <div className="kv-intro-word text-center">
        <div className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">{name}</div>
        <div className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">{line}</div>
      </div>
    </div>
  );
}
