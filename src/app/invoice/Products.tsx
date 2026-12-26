"use client";

import { useRef, useState } from "react";
import { MAX_LEN, validateUnit } from "@/lib/validate";
import { sanitizeAmountInput } from "@/lib/amountToGeorgianWords";
import { formatTetri, priceToTetri } from "@/lib/invoice";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { buildIndex, searchIndex } from "@/lib/search";
import { NumberInput } from "../NumberInput";
import { type Data, newId, update } from "../store";
import { input, btn, tap, focusHeading } from "./ui";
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
  const [added, setAdded] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const unitError = validateUnit(unit); // a blank unit prints as "—" and comes back from Excel as "ც"
  const exists = data.products.some((p) => p.name === name.trim());
  const ok = name.trim() !== "" && !exists && unitError === "" && priceToTetri(price) !== null;
  const editOk = editing !== null && priceToTetri(editing.price) !== null;
  const saveEdit = () => {
    if (!editing || !editOk) return;
    update((d) => ({ ...d, products: d.products.map((x) => (x.id === editing.id ? { ...x, price: editing.price } : x)) }));
    setEditing(null);
  };
  const add = () => {
    if (!update((d) => ({
      ...d,
      products: [...d.products, { id: newId(), name: name.trim(), unit: unit.trim(), price }],
    }))) return; // storage full: the app says so
    setAdded(name.trim());
    setName("");
    setPrice("");
    nameRef.current?.focus(); // the button is disabled again: carry on with the next product
  };
  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_auto]">
        <Field label={t.app.products.name} error={exists ? t.app.invoice.productExists : undefined}><TextInput ref={nameRef} aria-invalid={exists} className={input} maxLength={MAX_LEN.productName} value={name} onChange={(e) => { setName(e.target.value); setAdded(""); }} /></Field>
        <Field label={t.app.products.unit} error={unitError ? t.err[unitError] : ""}>
          <TextInput className={`${input} ${unitError ? "border-red-500 dark:border-red-500" : ""}`} maxLength={MAX_LEN.unit} aria-invalid={!!unitError} value={unit} onChange={(e) => setUnit(e.target.value)} />
        </Field>
        <Field label={t.app.products.price}><NumberInput className={input} value={price} onChange={(e) => setPrice(sanitizeAmountInput(e.target.value))} /></Field>
        <button className={btn} disabled={!ok} onClick={add}>{t.app.products.add}</button>
      </div>
      <p className="-mt-2 text-xs text-slate-600 dark:text-slate-300">{t.app.products.hint}</p>
      <p role="status" className="-mt-2 text-sm font-medium text-green-700 empty:hidden dark:text-green-400">{added && `✓ ${fmt(t.app.products.added, { name: added })}`}</p>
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
            <span className="text-slate-600 dark:text-slate-300">{p.unit}</span>
            {editing?.id === p.id ? (
              <NumberInput
                className={`${input} w-24 text-right`}
                autoFocus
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
                  <button className={`${tap} text-xs font-medium text-blue-700 dark:text-blue-400 disabled:opacity-40`} disabled={!editOk} onClick={saveEdit}>{t.app.save}</button>
                  <button className={`${tap} text-xs text-slate-700 dark:text-slate-200`} onClick={() => setEditing(null)}>{t.app.cancel}</button>
                </>
              ) : (
                <button className={`${tap} text-xs text-blue-700 dark:text-blue-400`} aria-label={`${t.app.products.editPrice}: ${p.name}`} onClick={() => setEditing({ id: p.id, price: p.price })}>{t.app.products.editPrice}</button>
              )}
              <button className={`${tap} text-xs text-red-700 dark:text-red-400`} aria-label={`${t.app.delete}: ${p.name}`} onClick={() => {
                if (!confirm(fmt(t.app.confirmDeleteItem, { name: p.name }))) return;
                focusHeading(); // this button is about to go
                update((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) }));
              }}>{t.app.delete}</button>
            </div>
          </li>
        ))}
      </ul>
      {data.products.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">{t.app.products.empty}</p>}
      {data.products.length > 0 && shown.length === 0 && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{t.app.products.noMatch}</p>}
    </section>
  );
}
