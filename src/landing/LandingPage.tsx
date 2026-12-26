import { InvoiceView } from "@/app/InvoiceView";
import { Logo } from "@/app/brand/Logo";
import { jsonLd } from "@/lib/seo";
import { abs, BASE_PATH, href, LANDING_PATH, LOCALES, SITE_NAME, type Locale } from "@/lib/site";
import { COPY, LANG_NAMES } from "./content";
import { Icon } from "./Icons";
import { LangBanner, LangLinks, ThemeButton } from "./LandingClient";
import { sampleInvoice } from "./sampleInvoice";

const cta =
  "inline-flex min-h-11 items-center justify-center rounded-xl px-6 py-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";

export function LandingPage({ lang }: { lang: Locale }) {
  const c = COPY[lang];
  const appHref = href(`/app/?lang=${lang}#new`);
  const demoHref = href(`/app/?lang=${lang}&demo=1#dashboard`);
  const wordsHref = href("/words/");
  const langLinks = LOCALES.map((l) => ({ lang: l, label: LANG_NAMES[l], href: href(LANDING_PATH[l]) }));

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: SITE_NAME,
      url: abs(LANDING_PATH[lang]),
      description: c.appDescription,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: lang,
      offers: { "@type": "Offer", price: "0", priceCurrency: "GEL" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: lang,
      mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <>
      {lang === "en" && (
        // Old links like /#invoice/5 or /#dashboard opened the app at the site root: send them to /app/.
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var h=location.hash;if(/^#(new|dashboard|list|customers|products|me|invoice\\/)/.test(h))location.replace(${JSON.stringify(BASE_PATH + "/app/")}+h)})()`,
          }}
        />
      )}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900 focus:shadow-lg"
      >
        {c.nav.skip}
      </a>

      <LangBanner pageLang={lang} hrefs={Object.fromEntries(langLinks.map((l) => [l.lang, l.href])) as Record<Locale, string>} />

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className={`${container} flex h-14 items-center justify-between gap-3`}>
          <a
            href={href(LANDING_PATH[lang])}
            aria-label={SITE_NAME}
            className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Logo size={30} />
          </a>
          <div className="flex items-center gap-2">
            <LangLinks links={langLinks} current={lang} label={c.nav.language} />
            <ThemeButton label={c.nav.theme} />
            <a
              href={appHref}
              className="hidden min-h-9 items-center rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 md:inline-flex"
            >
              {c.nav.openApp}
            </a>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-blue-50 via-white to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
          <div className={`${container} grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1fr_auto] lg:gap-16 lg:py-24`}>
            <div>
              <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl sm:leading-tight">
                <span className="bg-gradient-to-r from-blue-700 to-violet-700 bg-clip-text text-transparent dark:from-blue-400 dark:to-violet-400">
                  {c.hero.h1}
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-slate-700 dark:text-slate-300">{c.hero.sub}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href={appHref} className={`${cta} bg-gradient-to-r from-blue-700 to-violet-700 text-white shadow-lg shadow-blue-700/25 hover:from-blue-800 hover:to-violet-800`}>
                  {c.hero.cta}
                </a>
                <a
                  href={demoHref}
                  className={`${cta} border border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100 dark:hover:bg-blue-900`}
                >
                  {c.hero.demo}
                </a>
                <a
                  href={wordsHref}
                  className={`${cta} border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800`}
                >
                  {c.hero.secondary}
                </a>
              </div>
              <p className="mt-5 text-sm text-slate-600 dark:text-slate-400">{c.hero.note}</p>
            </div>

            {/* The real invoice sheet, scaled down in a fixed-size box (decorative) */}
            <div className="mx-auto lg:mx-0" aria-hidden="true">
              <div className="sheet-box shadow-2xl shadow-blue-900/20 ring-1 ring-slate-900/10 dark:ring-white/10">
                <div className="sheet-inner pointer-events-none select-none" inert>
                  <InvoiceView inv={sampleInvoice()} decorative />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section aria-labelledby="features" className={`${container} py-14 sm:py-20`}>
          <h2 id="features" className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
            {c.featuresTitle}
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.features.map((f) => (
              <li
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  <Icon name={f.icon} />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-slate-700 dark:text-slate-300">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section aria-labelledby="how" className="bg-slate-50 py-14 dark:bg-slate-900/60 sm:py-20">
          <div className={container}>
            <h2 id="how" className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
              {c.howTitle}
            </h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s.title} className="relative rounded-2xl bg-white p-6 shadow-sm dark:bg-slate-900">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-700 to-violet-700 font-bold text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-slate-700 dark:text-slate-300">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq" className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
          <h2 id="faq" className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
            {c.faqTitle}
          </h2>
          <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {c.faq.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
                  <h3 className="text-base font-semibold">{f.q}</h3>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </summary>
                <p className="mt-3 text-slate-700 dark:text-slate-300">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing call to action */}
        <section className={`${container} pb-16 sm:pb-24`}>
          <div className="rounded-3xl bg-gradient-to-br from-blue-700 to-violet-700 px-6 py-12 text-center text-white">
            <p className="text-2xl font-bold sm:text-3xl">{c.ctaBand.title}</p>
            <a
              href={appHref}
              className={`${cta} mt-6 bg-white text-blue-800 hover:bg-blue-50`}
            >
              {c.ctaBand.button}
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60">
        <div className={`${container} flex flex-col gap-6 py-10 sm:flex-row sm:justify-between`}>
          <div>
            <Logo size={28} />
            <p className="mt-3 max-w-xs text-sm text-slate-600 dark:text-slate-400">{c.footer.tagline}</p>
          </div>
          <nav aria-label={SITE_NAME} className="flex flex-wrap gap-x-10 gap-y-6 text-sm">
            <ul className="flex flex-col gap-1">
              <li>
                <a href={href("/app/")} className="inline-flex min-h-8 items-center text-slate-700 hover:underline dark:text-slate-300">{c.footer.app}</a>
              </li>
              <li>
                <a href={wordsHref} className="inline-flex min-h-8 items-center text-slate-700 hover:underline dark:text-slate-300">{c.footer.words}</a>
              </li>
              <li>
                <a href={href(`/privacy/?lang=${lang}`)} className="inline-flex min-h-8 items-center text-slate-700 hover:underline dark:text-slate-300">{c.footer.privacy}</a>
              </li>
            </ul>
            <ul aria-label={c.footer.languages} className="flex flex-col gap-1">
              {langLinks.map((l) => (
                <li key={l.lang}>
                  <a href={l.href} lang={l.lang} hrefLang={l.lang} className="inline-flex min-h-8 items-center text-slate-700 hover:underline dark:text-slate-300">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className={`${container} pb-8 text-sm text-slate-600 dark:text-slate-400`}>{c.footer.rights}</p>
      </footer>

      {ld.map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(d) }} />
      ))}
    </>
  );
}
