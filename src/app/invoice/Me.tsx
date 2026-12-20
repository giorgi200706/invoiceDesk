"use client";

import { useId, useState } from "react";
import { LOGO_MAX_CHARS, isLogoDataUrl, logoSize } from "@/lib/logo";
import { type ValidationError, validateCode, validateEmail, validateIban, validateName, validatePhone } from "@/lib/validate";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { BackupCard } from "../Backup";
import { type Data, type Party, emptyParty, update } from "../store";
import { input, btn, btn2 } from "./ui";

/* ---------- party form (seller, customer) ---------- */

export function PartyFields({ p, set, withIban, showAll }: {
  p: Party; set: (p: Party) => void; withIban?: boolean; showAll?: boolean;
}) {
  const { t } = useT();
  const errors = partyErrors(p, withIban);
  // Required-but-empty errors show only after a save attempt; format errors show as soon as something is typed.
  const err = (k: keyof Party) => {
    const key = errors[k];
    return key && (showAll || String(p[k]).trim()) ? t.err[key] : "";
  };
  const fld = (k: keyof Party, label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => {
    const e = err(k);
    // Only free text is converted; code, phone, e-mail and IBAN stay Latin/digits.
    const Input = k === "name" || k === "address" ? TextInput : "input";
    return (
      <Field label={label} error={e}>
        <Input
          className={`${input} ${e ? "border-red-500 dark:border-red-500" : ""}`}
          value={String(p[k])}
          aria-invalid={!!e}
          onChange={(ev) => set({ ...p, [k]: ev.target.value })}
          {...extra}
        />
      </Field>
    );
  };
  const company = p.kind === "company";
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="flex gap-4 text-sm sm:col-span-2">
        {(["company", "person"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1">
            <input type="radio" checked={p.kind === k} onChange={() => set({ ...p, kind: k })} />
            {k === "company" ? t.app.party.company : t.app.party.person}
          </label>
        ))}
      </div>
      {fld("name", company ? t.app.party.nameCompany : t.app.party.namePerson)}
      {fld("code", company ? t.app.party.codeCompany : t.app.party.codePerson, { inputMode: "numeric" })}
      {fld("address", t.app.party.address)}
      {fld("phone", t.app.party.phone, { inputMode: "tel" })}
      {fld("email", t.app.party.email, { type: "email" })}
      {withIban && fld("iban", t.app.party.iban)}
    </div>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    // No opacity here: it would trap the number pad / calendar popovers under later content.
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {error && <span className="text-red-600">{error}</span>}
    </label>
  );
}

function partyErrors(p: Party, withIban?: boolean): Partial<Record<keyof Party, Exclude<ValidationError, "">>> {
  const e: Partial<Record<keyof Party, ValidationError>> = {
    name: validateName(p.name),
    code: validateCode(p.code, p.kind),
    phone: validatePhone(p.phone),
    email: validateEmail(p.email),
    iban: withIban ? validateIban(p.iban) : "",
  };
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as Partial<Record<keyof Party, Exclude<ValidationError, "">>>;
}

export const partyOk = (p: Party, withIban?: boolean) => Object.keys(partyErrors(p, withIban)).length === 0;

/** Trims fields and stores IBAN as "GE29NB..." (uppercase, no spaces). */
export const cleanParty = (p: Party): Party => ({
  ...p,
  name: p.name.trim(), code: p.code.trim(), address: p.address.trim(), phone: p.phone.trim(),
  email: p.email.trim(), iban: p.iban.replace(/\s/g, "").toUpperCase(),
});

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
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={pick} className="min-w-0 max-w-full" />
        {logo && <button type="button" className={btn2} onClick={() => { setError(""); onChange(undefined); }}>{t.app.me.logo.remove}</button>}
      </div>
      <span className="text-xs text-slate-600 dark:text-slate-300">{t.app.me.logo.hint}</span>
      {error && <span role="alert" className="text-red-600">{error}</span>}
    </div>
  );
}

/* ---------- my data ---------- */

export function Me({ data }: { data: Data }) {
  const { t } = useT();
  const seller = data.seller;
  const [p, setP] = useState<Party>(seller ?? emptyParty());
  const [saved, setSaved] = useState(false);
  const [tried, setTried] = useState(false);
  const save = () => {
    setTried(true);
    if (!partyOk(p, true)) return;
    update((d) => ({ ...d, seller: cleanParty(p) }));
    setSaved(true);
  };
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t.app.me.heading}</h2>
      <PartyFields p={p} set={(x) => { setP(x); setSaved(false); }} withIban showAll={tried} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5" checked={!!p.vatPayer} onChange={(e) => { setP({ ...p, vatPayer: e.target.checked }); setSaved(false); }} />
        <span>{t.app.me.vatPayer}<span className="block text-xs text-slate-600 dark:text-slate-300">{t.app.me.vatPayerHint}</span></span>
      </label>
      <LogoField logo={p.logo} onChange={(logo) => { setP({ ...p, logo }); setSaved(false); }} />
      <div className="flex items-center gap-3">
        <button className={btn} onClick={save}>{t.app.save}</button>
        {tried && !partyOk(p, true) && <span role="alert" className="text-sm text-red-600">{t.app.fixFields}</span>}
        {saved && <span className="text-sm text-green-600">{t.app.saved}</span>}
      </div>
      <BackupCard data={data} />
    </section>
  );
}

/* ---------- new invoice ---------- */
