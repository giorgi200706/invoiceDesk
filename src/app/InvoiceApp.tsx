"use client";

import { useEffect, useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { InvoiceView } from "./InvoiceView";
import { isDraft } from "@/lib/invoiceStatus";
import { BackupBanner, Welcome } from "./Backup";
import { Dashboard } from "./Dashboard";
import { go, openInvoice, useRoute } from "./shell/nav";
import { syncDemoFromUrl, useData } from "./store";
import { FitToWidth, PriceChanges, PrintActions, StatusBar } from "./invoice/InvoiceActions";
import { Me } from "./invoice/Me";
import { NewInvoice, startCopy } from "./invoice/NewInvoice";
import { InvoiceList } from "./invoice/InvoiceList";
import { Customers } from "./invoice/Customers";
import { Products } from "./invoice/Products";

// Page titles (t.app.titles); navigation itself is the toolbar (shell/Toolbar.tsx), route state is the URL hash.
export function InvoiceApp() {
  useEffect(() => {
    if (syncDemoFromUrl() && !location.hash) go("dashboard");
  }, []); // runs once on entry
  const data = useData();
  const { t, lang } = useT();
  const { tab, invoice } = useRoute();
  const [editing, setEditing] = useState<string | null>(null);

  if (!data) return null;

  // Not in demo mode (?demo=1: data in memory only, nothing to lose).
  const real = new URLSearchParams(location.search).get("demo") !== "1";
  const banner = real && <BackupBanner data={data} />;
  const viewing = invoice ? data.invoices.find((i) => i.number === invoice) ?? null : null;
  if (viewing && editing === viewing.number && isDraft(viewing)) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{fmt(t.app.status.editTitle, { n: viewing.number })}</h1>
        <NewInvoice
          key={"edit-" + viewing.number}
          data={data}
          editing={viewing}
          onCancel={() => setEditing(null)}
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
      <main className="flex flex-col gap-4 p-4 print:p-0">
        {banner}
        <PrintActions inv={viewing} customers={data.customers} />
        {lang !== "ka" && <p className="text-xs opacity-60 print:hidden">{t.app.status.sheetGeorgian}</p>}
        <StatusBar inv={viewing} replacedBy={data.invoices.find((i) => i.corrects === viewing.number)?.number} onEdit={() => setEditing(viewing.number)} />
        <PriceChanges inv={viewing} products={data.products} />
        <FitToWidth>
          <InvoiceView inv={viewing} logo={data.seller?.logo} />
        </FitToWidth>
      </main>
    );
  }

  return (
    <main className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 ${tab === "dashboard" ? "max-w-6xl" : "max-w-4xl"}`}>
      {real && <Welcome data={data} />}
      {banner}
      {/* The dashboard has its own gradient heading */}
      {tab !== "dashboard" && <h1 className="text-2xl font-semibold tracking-tight">{t.app.titles[tab]}</h1>}
      {tab === "dashboard" && <Dashboard data={data} locale={lang} t={t.dashboard} />}
      {tab === "new" && (
        <NewInvoice
          data={data}
          onSaved={(inv) => openInvoice(inv.number)}
          goMe={() => go("me")}
        />
      )}
      {tab === "list" && (
        <InvoiceList
          data={data}
          open={(inv) => openInvoice(inv.number)}
          copy={(inv) => startCopy(inv, data.products)}
        />
      )}
      {tab === "customers" && <Customers data={data} />}
      {tab === "products" && <Products data={data} />}
      {tab === "me" && <Me data={data} />}
    </main>
  );
}
