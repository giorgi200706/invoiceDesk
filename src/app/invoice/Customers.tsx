"use client";

import { useEffect, useRef, useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { buildIndex, searchIndex } from "@/lib/search";
import { type Data, type Party, emptyParty, update } from "../store";
import { input, btn, btn2, tap, focusHeading } from "./ui";
import { keep, loadKept } from "./kept";
import { Field, FixSummary, PartyFields, cleanParty, partyOk, partyTyped, useFocusFirstInvalid } from "./Me";

export function Customers({ data }: { data: Data }) {
  const { t } = useT();
  // An edit belongs to the customer as saved when it started: changed or deleted since (another tab), it no longer applies.
  const savedAs = (id: string) => JSON.stringify(data.customers.find((x) => x.id === id) ?? null);
  const [kept, setKept] = useState<{ p: Party; base: string } | null>(() => loadKept("customer"));
  const edit = kept && kept.base === savedAs(kept.p.id) ? kept.p : null;
  const setEdit = (p: Party | null) => { const k = p && { p, base: savedAs(p.id) }; setKept(k); keep("customer", k); };
  const [tried, setTried] = useState(false);
  const [q, setQ] = useState("");
  const [saved, setSaved] = useState("");
  const [formRef, focusInvalid] = useFocusFirstInvalid();
  // After Save / Cancel the form (and the focused button) disappears: hand focus back to "+ New customer".
  const newBtn = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!edit && refocus.current) { refocus.current = false; newBtn.current?.focus(); }
  }, [edit]);
  // Same search as the buyer picker: name or ID code, Latin typing finds Georgian names.
  const shown = q.trim()
    ? searchIndex(buildIndex(data.customers, (c) => [c.name, c.code]), q, Infinity).map((m) => m.item)
    : data.customers;
  const open = (p: Party | null) => { setEdit(p); setTried(false); setSaved(""); refocus.current = !p; };
  // The ID code identifies a customer (Excel restore keys on it): no two customers share one.
  const takenCodes = edit ? data.customers.filter((x) => x.id !== edit.id).map((x) => x.code) : [];
  const typed = () => {
    if (!edit) return false;
    const before = data.customers.find((x) => x.id === edit.id);
    return before ? JSON.stringify(before) !== JSON.stringify(edit) : partyTyped(edit);
  };
  const save = () => {
    if (!edit) return;
    setTried(true);
    if (!partyOk(edit, false, takenCodes)) return focusInvalid();
    const c = cleanParty(edit);
    if (!update((d) => ({ ...d, customers: [...d.customers.filter((x) => x.id !== c.id), c] }))) return; // storage full: the app says so
    open(null);
    setSaved(c.name);
  };
  return (
    <section className="flex flex-col gap-4">
      {edit ? (
        <>
          <div ref={formRef}><PartyFields p={edit} set={setEdit} showAll={tried} takenCodes={takenCodes} autoFocus /></div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={btn} onClick={save}>{t.app.save}</button>
            <button className={btn2} onClick={() => open(null)}>{t.app.cancel}</button>
            {tried && !partyOk(edit, false, takenCodes) && <FixSummary p={edit} takenCodes={takenCodes} />}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button ref={newBtn} className={btn} onClick={() => open(emptyParty())}>{t.app.invoice.newCustomer}</button>
          <span role="status" className="text-sm font-medium text-green-700 dark:text-green-400">{saved && `✓ ${t.app.saved}: ${saved}`}</span>
        </div>
      )}
      {data.customers.length > 0 && (
        <div className="max-w-md">
          <Field label={t.app.customers.search}>
            <TextInput className={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
        </div>
      )}
      <ul className="divide-y divide-gray-200 text-sm dark:divide-gray-800">
        {shown.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2">
            <span className="flex-1">{c.name} <span className="text-slate-600 dark:text-slate-300">{c.code} {c.address}</span></span>
            <button className={`${tap} text-xs text-slate-700 dark:text-slate-200`} aria-label={`${t.app.edit}: ${c.name}`} onClick={() => { if (!typed() || confirm(t.app.confirmDiscard)) open({ ...c }); }}>{t.app.edit}</button>
            <button className={`${tap} text-xs text-red-700 dark:text-red-400`} aria-label={`${t.app.delete}: ${c.name}`} onClick={() => {
              if (!confirm(fmt(t.app.confirmDeleteItem, { name: c.name }))) return;
              if (newBtn.current) newBtn.current.focus(); else focusHeading(); // this button is about to go
              update((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== c.id) }));
            }}>{t.app.delete}</button>
          </li>
        ))}
      </ul>
      {data.customers.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">{t.app.customers.empty}</p>}
      {data.customers.length > 0 && shown.length === 0 && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{t.app.customers.noMatch}</p>}
    </section>
  );
}
