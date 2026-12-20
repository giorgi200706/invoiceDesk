"use client";

import { useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { buildIndex, searchIndex } from "@/lib/search";
import { type Data, type Party, emptyParty, update } from "../store";
import { input, btn, btn2 } from "./ui";
import { Field, PartyFields, cleanParty, partyOk } from "./Me";

export function Customers({ data }: { data: Data }) {
  const { t } = useT();
  const [edit, setEdit] = useState<Party | null>(null);
  const [tried, setTried] = useState(false);
  const [q, setQ] = useState("");
  // Same search as the buyer picker: name or ID code, Latin typing finds Georgian names.
  const shown = q.trim()
    ? searchIndex(buildIndex(data.customers, (c) => [c.name, c.code]), q, Infinity).map((m) => m.item)
    : data.customers;
  const open = (p: Party | null) => { setEdit(p); setTried(false); };
  const save = () => {
    if (!edit) return;
    setTried(true);
    if (!partyOk(edit)) return;
    const c = cleanParty(edit);
    update((d) => ({ ...d, customers: [...d.customers.filter((x) => x.id !== c.id), c] }));
    open(null);
  };
  return (
    <section className="flex flex-col gap-4">
      {edit ? (
        <>
          <PartyFields p={edit} set={setEdit} showAll={tried} />
          <div className="flex items-center gap-2">
            <button className={btn} onClick={save}>{t.app.save}</button>
            <button className={btn2} onClick={() => open(null)}>{t.app.cancel}</button>
            {tried && !partyOk(edit) && <span role="alert" className="text-sm text-red-600">{t.app.fixFields}</span>}
          </div>
        </>
      ) : (
        <button className={`${btn} self-start`} onClick={() => open(emptyParty())}>{t.app.invoice.newCustomer}</button>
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
            <span className="flex-1">{c.name} <span className="opacity-50">{c.code} {c.address}</span></span>
            <button className="text-xs opacity-60 hover:opacity-100" onClick={() => open({ ...c })}>{t.app.edit}</button>
            <button className="text-xs text-red-600 opacity-60 hover:opacity-100" onClick={() => { if (confirm(fmt(t.app.confirmDeleteItem, { name: c.name }))) update((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== c.id) })); }}>{t.app.delete}</button>
          </li>
        ))}
      </ul>
      {data.customers.length === 0 && <p className="text-sm opacity-60">{t.app.customers.empty}</p>}
      {data.customers.length > 0 && shown.length === 0 && <p role="status" className="text-sm opacity-60">{t.app.customers.noMatch}</p>}
    </section>
  );
}
