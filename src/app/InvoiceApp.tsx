"use client";

import { useEffect, useReducer, useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { InvoiceView } from "./InvoiceView";
import { isDraft } from "@/lib/invoiceStatus";
import { SITE_NAME } from "@/lib/site";
import { BackupBanner, Welcome } from "./Backup";
import { Dashboard } from "./Dashboard";
import { go, openInvoice, useRoute } from "./shell/nav";
import { syncDemoFromUrl, useAccountId, useData } from "./store";
import { FitToWidth, PriceChanges, PrintActions, StatusBar } from "./invoice/InvoiceActions";
import { Me } from "./invoice/Me";
import { formTouched, hasKeptEdits, NewInvoice, startCopy } from "./invoice/NewInvoice";
import { keep } from "./invoice/kept";
import { InvoiceList } from "./invoice/InvoiceList";
import { Customers } from "./invoice/Customers";
import { Products } from "./invoice/Products";

// Page titles (t.app.titles); navigation itself is the toolbar (shell/Toolbar.tsx), route state is the URL hash.
export function InvoiceApp() {
  // Another account (signed in or out, maybe in another tab): every open form starts anew, so nothing typed for one is saved in the other.
  return <Screens key={useAccountId() ?? ""} />;
}

function Screens() {
  useEffect(() => {
    if (syncDemoFromUrl() && !location.hash) go("dashboard");
  }, []); // runs once on entry
  const data = useData();
  const { t, lang } = useT();
  const { tab, invoice } = useRoute();
  const [editing, setEditing] = useState<string | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const viewing = data && invoice ? data.invoices.find((i) => i.number === invoice) ?? null : null;
  // Unsaved edits reopen the editor, so a draft is never issued or printed without them.
  const editor = !!viewing && isDraft(viewing) && (editing === viewing.number || hasKeptEdits(viewing));

  // One title per screen, in the UI language ("Customers · Invoice Desk").
  const title = viewing ? fmt(editor ? t.app.status.editTitle : t.app.invoiceTitle, { n: viewing.number }) : t.app.titles[tab];
  useEffect(() => {
    const full = `${title} · ${SITE_NAME}`;
    document.title = full;
    // Next may write the static metadata title after hydration (streamed metadata): put ours back.
    // (Not while printing: printInvoice sets the PDF's file name as the title for a moment.)
    const keep = new MutationObserver(() => {
      if (document.title !== full && !document.documentElement.hasAttribute("data-invoice-style")) document.title = full;
    });
    keep.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => keep.disconnect();
  }, [title]);
  // The editor replaces the status box that had focus (e.g. after "Correct" opened the new draft): start at its heading.
  useEffect(() => {
    if (editor) document.querySelector<HTMLElement>("main h1")?.focus();
  }, [editor]);

  // The list's filters last only between the list and its invoices (whose tab is "list" too).
  useEffect(() => {
    if (tab !== "list") keep("list", null);
  }, [tab]);

  if (!data) return null;

  // Not in demo mode (?demo=1: data in memory only, nothing to lose).
  const real = new URLSearchParams(location.search).get("demo") !== "1";
  const banner = real && <BackupBanner data={data} />;
  if (viewing && editor) {
    return (
      <main id="main" className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{title}</h1>
        <NewInvoice
          key={"edit-" + JSON.stringify(viewing)} // saved again in another tab: start from that, old edits must not overwrite it
          data={data}
          editing={viewing}
          onCancel={() => {
            setEditing(null);
            rerender(); // after a reload only the kept edits held the editor open, and `editing` was null already
            window.scrollTo(0, 0);
          }}
          onSaved={(inv) => {
            setEditing(null);
            openInvoice(inv.number);
          }}
          goMe={() => go("me")}
        />
      </main>
    );
  }
  if (viewing) {
    return (
      <main id="main" className="flex flex-col gap-4 p-4 print:p-0">
        {banner}
        {/* Keys: an open step (cancel reason, client's e-mail) must not carry over to the next invoice */}
        <PrintActions key={"print-" + viewing.number} inv={viewing} customers={data.customers} />
        {lang !== "ka" && <p className="text-xs text-slate-600 dark:text-slate-300 print:hidden">{t.app.status.sheetGeorgian}</p>}
        <StatusBar key={"status-" + viewing.number} inv={viewing} replacedBy={data.invoices.find((i) => i.corrects === viewing.number)?.number} onEdit={() => setEditing(viewing.number)} />
        <PriceChanges inv={viewing} products={data.products} />
        <FitToWidth>
          <InvoiceView inv={viewing} logo={data.seller?.logo} />
        </FitToWidth>
      </main>
    );
  }

  return (
    <main id="main" className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 ${tab === "dashboard" ? "max-w-6xl" : "max-w-4xl"}`}>
      {real && <Welcome data={data} />}
      {banner}
      {/* The dashboard has its own gradient heading */}
      {tab !== "dashboard" && <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{title}</h1>}
      {tab === "dashboard" && <Dashboard data={data} locale={lang} t={t.dashboard} />}
      {tab === "new" && (
        <NewInvoice
          key={String(!data.seller)} // signed-out work was just moved here: load the form that came with it
          data={data}
          onSaved={(inv) => openInvoice(inv.number)}
          goMe={() => go("me")}
        />
      )}
      {invoice && <p role="status" className="text-sm text-amber-700 dark:text-amber-400">{fmt(t.app.list.notFound, { n: invoice })}</p>}
      {tab === "list" && (
        <InvoiceList
          data={data}
          open={(inv) => openInvoice(inv.number)}
          copy={(inv) => { if (!formTouched() || confirm(t.app.confirmDiscard)) startCopy(inv, data.products); }}
        />
      )}
      {tab === "customers" && <Customers data={data} />}
      {tab === "products" && <Products data={data} />}
      {tab === "me" && <Me data={data} />}
    </main>
  );
}
