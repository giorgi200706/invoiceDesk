"use client";

import { useState } from "react";
import { sanitizeAmountInput } from "@/lib/amountToGeorgianWords";
import { formatTetri, priceToTetri } from "@/lib/invoice";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { buildIndex, searchIndex } from "@/lib/search";
import { NumberInput } from "../NumberInput";
import { type Data, newId, update } from "../store";
import { input, btn } from "./ui";
import { Field } from "./Me";

export function Products({ data }: { data: Data }) {
  const { t } = useT();
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("ც");
  const [price, setPrice] = useState("");
  // Price edit in place; saved invoices keep their own copy of the price, so they don't change.
  const [editing, setEditing] = useState<{ id: string; price: string } | null>(null);
  const [q, setQ] = useState("");
  const shown = q.trim() ? searchIndex(buildIndex(data.products, (p) => [p.name]), q, Infinity).map((m) => m.item) : data.products;
  const ok = name.trim() !== "" && priceToTetri(price) !== null;
  const editOk = editing !== null && priceToTetri(editing.price) !== null;
  const saveEdit = () => {
    if (!editing || !editOk) return;
    update((d) => ({ ...d, products: d.products.map((x) => (x.id === editing.id ? { ...x, price: editing.price } : x)) }));
    setEditing(null);
  };
  const add = () => {
    update((d) => ({
      ...d,
      products: [...d.products.filter((p) => p.name !== name.trim()), { id: newId(), name: name.trim(), unit, price }],
    }));
    setName("");
    setPrice("");
  };
  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_auto]">
        <Field label={t.app.products.name}><TextInput className={input} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t.app.products.unit}><TextInput className={input} value={unit} onChange={(e) => setUnit(e.target.value)} /></Field>
        <Field label={t.app.products.price}><NumberInput className={input} value={price} onChange={(e) => setPrice(sanitizeAmountInput(e.target.value))} /></Field>
        <button className={btn} disabled={!ok} onClick={add}>{t.app.products.add}</button>
      </div>
      <p className="-mt-2 text-xs opacity-60">{t.app.products.hint}</p>
      {data.products.length > 0 && (
        <div className="max-w-md">
          <Field label={t.app.products.search}>
            <TextInput className={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
        </div>
      )}
      <ul className="divide-y divide-gray-200 text-sm dark:divide-gray-800">
        {shown.map((p) => (
          // Phones: name · unit · price on one line, the buttons on the next.
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="min-w-0 flex-1 break-words">{p.name}</span>
            <span className="opacity-60">{p.unit}</span>
            {editing?.id === p.id ? (
              <NumberInput
                className={`${input} w-24 text-right`}
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
                aria-label={`${t.app.products.price}: ${p.name}`}
                aria-invalid={!editOk}
                value={editing.price}
                onChange={(e) => setEditing({ id: p.id, price: sanitizeAmountInput(e.target.value) })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveEdit();
                  if (e.key === "Escape") setEditing(null);
                }}
              />
            ) : (
              <span className="w-20 text-right tabular-nums">{formatTetri(priceToTetri(p.price) ?? 0)} ₾</span>
            )}
            <div className="flex basis-full justify-end gap-4 sm:basis-auto sm:gap-3">
              {editing?.id === p.id ? (
                <>
                  <button className="text-xs font-medium text-blue-600 disabled:opacity-40" disabled={!editOk} onClick={saveEdit}>{t.app.save}</button>
                  <button className="text-xs opacity-60 hover:opacity-100" onClick={() => setEditing(null)}>{t.app.cancel}</button>
                </>
              ) : (
                <button className="text-xs text-blue-600 opacity-70 hover:opacity-100" aria-label={`${t.app.products.editPrice}: ${p.name}`} onClick={() => setEditing({ id: p.id, price: p.price })}>{t.app.products.editPrice}</button>
              )}
              <button className="text-xs text-red-600 opacity-60 hover:opacity-100" onClick={() => { if (confirm(fmt(t.app.confirmDeleteItem, { name: p.name }))) update((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) })); }}>{t.app.delete}</button>
            </div>
          </li>
        ))}
      </ul>
      {data.products.length === 0 && <p className="text-sm opacity-60">{t.app.products.empty}</p>}
      {data.products.length > 0 && shown.length === 0 && <p role="status" className="text-sm opacity-60">{t.app.products.noMatch}</p>}
    </section>
  );
}
