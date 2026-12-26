"use client";

import { cloneElement, isValidElement, useEffect, useId, useRef, useState } from "react";
import { fmt } from "@/i18n";
import { LOGO_MAX_CHARS, isLogoDataUrl, logoSize } from "@/lib/logo";
import { MAX_LEN, type ValidationError, validateCode, validateCodeFree, validateEmail, validateIban, validateName, validatePhone } from "@/lib/validate";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { BackupCard } from "../Backup";
import { type Data, type Party, emptyParty, update } from "../store";
import { go } from "../shell/nav";
import { keep, loadKept } from "./kept";
import { input, btn, btn2 } from "./ui";

/* ---------- party form (seller, customer) ---------- */

type PartyLabels = Record<"name" | "code" | "address" | "phone" | "email" | "iban", string>;

function partyLabels(t: ReturnType<typeof useT>["t"], p: Party): PartyLabels {
  const company = p.kind === "company";
  return {
    name: company ? t.app.party.nameCompany : t.app.party.namePerson,
    code: company ? t.app.party.codeCompany : t.app.party.codePerson,
    address: t.app.party.address, phone: t.app.party.phone, email: t.app.party.email, iban: t.app.party.iban,
  };
}

/** Failed save → after the next render, focus the first field marked invalid inside `ref`. */
export function useFocusFirstInvalid() {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [n]);
  return [ref, () => setN((x) => x + 1)] as const;
}

export function PartyFields({ p, set, withIban, showAll, takenCodes, autoFocus }: {
  p: Party; set: (p: Party) => void; withIban?: boolean; showAll?: boolean; takenCodes?: readonly string[]; autoFocus?: boolean;
}) {
  const { t } = useT();
  const errors = partyErrors(p, withIban, takenCodes);
  const labels = partyLabels(t, p);
  // Required-but-empty errors show only after a save attempt; format errors show as soon as something is typed.
  const err = (k: keyof Party) => {
    const key = errors[k];
    return key && (showAll || String(p[k]).trim()) ? t.err[key] : "";
  };
  const fld = (k: keyof PartyLabels, extra?: React.InputHTMLAttributes<HTMLInputElement>) => {
    const e = err(k);
    // Only free text is converted; code, phone, e-mail and IBAN stay Latin/digits.
    const Input = k === "name" || k === "address" ? TextInput : "input";
    return (
      <Field label={labels[k]} error={e}>
        <Input
          className={`${input} ${e ? "border-red-500 dark:border-red-500" : ""}`}
          value={String(p[k])}
          aria-invalid={!!e}
          maxLength={MAX_LEN[k]}
          onChange={(ev) => set({ ...p, [k]: ev.target.value })}
          {...extra}
        />
      </Field>
    );
  };
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="flex gap-4 text-sm sm:col-span-2">
        {(["company", "person"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1.5">
            <input type="radio" className="size-6" checked={p.kind === k} onChange={() => set({ ...p, kind: k })} />
            {k === "company" ? t.app.party.company : t.app.party.person}
          </label>
        ))}
      </div>
      {fld("name", { autoFocus })}
      {fld("code", { inputMode: "numeric" })}
      {fld("address")}
      {fld("phone", { inputMode: "tel" })}
      {fld("email", { type: "email" })}
      {withIban && fld("iban")}
    </div>
  );
}

/** "Fix these fields: Company name, ID code." Names the fields, so it does not rely on the red colour. */
export function FixSummary({ p, withIban, takenCodes }: { p: Party; withIban?: boolean; takenCodes?: readonly string[] }) {
  const { t } = useT();
  const labels = partyLabels(t, p);
  // "Company name *" / "ID code * (9 digits)" → "Company name" / "ID code"
  const plain = (s: string) => s.replace(/\s*\(.*?\)/g, "").replace(/\s*\*/g, "").trim();
  const names = (Object.keys(partyErrors(p, withIban, takenCodes)) as (keyof PartyLabels)[]).map((k) => plain(labels[k]));
  return <span role="alert" className="text-sm text-red-700 dark:text-red-400">{fmt(t.app.fixFieldsList, { fields: names.join(", ") })}</span>;
}

export function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  const errId = useId();
  return (
    // No opacity here: it would trap the number pad / calendar popovers under later content.
    <div className="flex flex-col gap-1 text-xs">
      <label className="flex flex-col gap-1">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        {error && isValidElement<{ "aria-describedby"?: string }>(children) ? cloneElement(children, { "aria-describedby": errId }) : children}
      </label>
      {error && <span id={errId} className="text-red-700 dark:text-red-400">{error}</span>}
    </div>
  );
}

function partyErrors(p: Party, withIban?: boolean, takenCodes?: readonly string[]): Partial<Record<keyof Party, Exclude<ValidationError, "">>> {
  const e: Partial<Record<keyof Party, ValidationError>> = {
    name: validateName(p.name),
    code: validateCode(p.code, p.kind) || validateCodeFree(p.code, takenCodes ?? []),
    phone: validatePhone(p.phone),
    email: validateEmail(p.email),
    iban: withIban ? validateIban(p.iban) : "",
  };
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as Partial<Record<keyof Party, Exclude<ValidationError, "">>>;
}

export const partyOk = (p: Party, withIban?: boolean, takenCodes?: readonly string[]) => Object.keys(partyErrors(p, withIban, takenCodes)).length === 0;

/** Trims fields and stores IBAN as "GE29NB..." (uppercase, no spaces). */
export const cleanParty = (p: Party): Party => ({
  ...p,
  name: p.name.trim(), code: p.code.trim(), address: p.address.trim(), phone: p.phone.trim(),
  email: p.email.trim(), iban: p.iban.replace(/\s/g, "").toUpperCase(),
});

/** Anything typed into an empty party form. */
export const partyTyped = (p: Party) => !!(p.name || p.code || p.address || p.phone || p.email);

/* ---------- logo ---------- */

/** Any browser image (SVG too) → small PNG (if it has transparency) or JPEG data URL, or null if it is no image / too big. */
async function toLogo(file: File): Promise<"notImage" | "tooBig" | string> {
  if (!file.type.startsWith("image/")) return "notImage";
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { return "notImage"; }
    // SVG without a size reports 0: draw it at the largest size
    const [w, h] = logoSize(img.naturalWidth || 240, img.naturalHeight || 240);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return "notImage";
    ctx.drawImage(img, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    let alpha = false;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 255) { alpha = true; break; }
    if (!alpha) { // JPEG has no alpha: paint on white first
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
    }
    const out = alpha ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85);
    return out.length <= LOGO_MAX_CHARS && isLogoDataUrl(out) ? out : "tooBig";
  } finally {
    URL.revokeObjectURL(url);
  }
}

function LogoField({ logo, onChange }: { logo?: string; onChange: (logo?: string) => void }) {
  const { t } = useT();
  const id = useId();
  const [error, setError] = useState("");
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    const r = await toLogo(file);
    if (r === "notImage" || r === "tooBig") return setError(t.app.me.logo[r]);
    setError("");
    onChange(r);
  };
  return (
    <div className="flex flex-col gap-2 text-sm">
      <label htmlFor={id}>{t.app.me.logo.label}</label>
      <div className="flex flex-wrap items-center gap-3">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element -- a small data URL
          <img src={logo} alt={t.app.me.logo.alt} className="max-h-16 max-w-40 rounded border border-slate-300 bg-white object-contain p-1 dark:border-slate-600" />
        )}
        {/* The real input stays in the page (keyboard, screen readers); the label next to it is the button people see. */}
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={pick} className="peer sr-only" />
        <label htmlFor={id} className={`${btn2} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600`}>
          {logo ? t.app.me.logo.change : t.app.me.logo.choose}
        </label>
        {logo && <button type="button" className={btn2} onClick={() => { setError(""); onChange(undefined); }}>{t.app.me.logo.remove}</button>}
      </div>
      <span className="text-xs text-slate-600 dark:text-slate-300">{t.app.me.logo.hint}</span>
      {error && <span role="alert" className="text-red-700 dark:text-red-400">{error}</span>}
    </div>
  );
}

/* ---------- my data ---------- */

export function Me({ data }: { data: Data }) {
  const { t } = useT();
  const seller = data.seller;
  // The form shows the stored seller until the user edits. A draft is tied to the stored seller it started from, so
  // a restore (Open saved file) replaces the form too instead of leaving stale values that Save would write back.
  const sellerKey = JSON.stringify(seller ?? null);
  const [blank] = useState(emptyParty);
  const [draft, setDraft] = useState<{ key: string; p: Party } | null>(() => {
    const p = loadKept<Party>("me", sellerKey);
    return p && { key: sellerKey, p };
  });
  const p = draft && draft.key === sellerKey ? draft.p : seller ?? blank;
  const [saved, setSaved] = useState(false);
  const [first, setFirst] = useState(false); // the very first save: point to the next step
  const [tried, setTried] = useState(false);
  const [formRef, focusInvalid] = useFocusFirstInvalid();
  const edit = (x: Party) => { setDraft({ key: sellerKey, p: x }); keep("me", x, sellerKey); setSaved(false); };
  const save = () => {
    setTried(true);
    if (!partyOk(p, true)) return focusInvalid();
    const firstTime = !seller;
    if (!update((d) => ({ ...d, seller: cleanParty(p) }))) return; // storage full: the app shows why; nothing is saved
    setDraft(null);
    keep("me", null);
    setSaved(true);
    setFirst(firstTime);
  };
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t.app.me.heading}</h2>
      <div ref={formRef} className="flex flex-col gap-4">
        <PartyFields p={p} set={edit} withIban showAll={tried} />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="size-6 shrink-0" checked={!!p.vatPayer} onChange={(e) => edit({ ...p, vatPayer: e.target.checked })} />
          <span>{t.app.me.vatPayer}<span className="block text-xs text-slate-600 dark:text-slate-300">{t.app.me.vatPayerHint}</span></span>
        </label>
        <LogoField logo={p.logo} onChange={(logo) => edit({ ...p, logo })} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className={btn} onClick={save}>{t.app.save}</button>
        {tried && !partyOk(p, true) && <FixSummary p={p} withIban />}
        <span role="status" className="text-sm font-medium text-green-700 dark:text-green-400">{saved && `✓ ${t.app.saved}`}</span>
        {draft?.key === sellerKey && <span className="text-sm text-amber-700 dark:text-amber-400">{t.app.unsaved}</span>}
      </div>
      {saved && first && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>{t.app.me.next.lead}</span>
          <button className={btn} onClick={() => go("products")}>{t.app.me.next.products}</button>
          <button className={btn2} onClick={() => go("new")}>{t.app.me.next.invoice}</button>
        </div>
      )}
      <BackupCard data={data} />
    </section>
  );
}

/* ---------- new invoice ---------- */
