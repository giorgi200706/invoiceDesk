import type { Metadata } from "next";
import { AmountToWords } from "@/app/AmountToWords";
import { amountToGeorgianWords } from "@/lib/amountToGeorgianWords";
import { jsonLd, pageMetadata } from "@/lib/seo";
import { WordsTestsLink } from "./WordsHeading";

export const metadata: Metadata = pageMetadata({
  title: "თანხა სიტყვებით — ლარი და თეთრი | Invoice Desk",
  description:
    "თანხა სიტყვებით ქართულად: ჩაწერეთ თანხა და მიიღეთ წერილობითი ფორმა ლარებსა და თეთრებში. უფასო, რეგისტრაციის გარეშე.",
  path: "/words/",
});

const EXAMPLES = ["0,01", "5", "12,50", "125,75", "1000", "2048,30", "1 000 000"].map((a) => a.replace(/\s/g, ""));

const FAQ = [
  {
    q: "როგორ იწერება თანხა სიტყვებით ქართულად?",
    a: "ჯერ იწერება ლარების რაოდენობა, შემდეგ სიტყვა „ლარი“, შემდეგ „და“ და თეთრების რაოდენობა სიტყვა „თეთრით“. ორივე ნაწილი ყოველთვის ჩანს, თუნდაც ერთ-ერთი ნული იყოს.",
  },
  {
    q: "რა დიაპაზონის თანხა იცვლება?",
    a: "0-დან 999 999 999,99 ლარამდე, მაქსიმუმ ორი ათწილადით. ათწილადის გამყოფად ივარგებს წერტილიც და მძიმეც.",
  },
  {
    q: "სად გამოიყენება თანხა სიტყვებით?",
    a: "ინვოისებში, ხელშეკრულებებსა და ანგარიშ-ფაქტურებში, სადაც თანხა ციფრებითაც და სიტყვებითაც უნდა მიეთითოს.",
  },
  {
    q: "ინვოისში თანხა სიტყვებით ავტომატურად ჩაიწერება?",
    a: "დიახ. Invoice Desk-ში ინვოისის ჯამი ავტომატურად იწერება ქართულად სიტყვებით და ბეჭდვის დროს ინვოისზე ჩანს.",
  },
];

export default function WordsPage() {
  const examples = EXAMPLES.map((a) => ({ a: a.replace(".", ","), words: amountToGeorgianWords(a.replace(",", ".")) }));
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-12">
      <header lang="ka" className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold sm:text-3xl">თანხა სიტყვებით — ლარი და თეთრი</h1>
        <p className="text-slate-700 dark:text-slate-300">
          ჩაწერეთ თანხა ციფრებით და მაშინვე მიიღებთ მის ქართულ წერილობით ფორმას, მაგალითად ინვოისისთვის ან ხელშეკრულებისთვის.
        </p>
      </header>
      <AmountToWords />

      <section lang="ka" aria-labelledby="ex" className="flex flex-col gap-3">
        <h2 id="ex" className="text-xl font-semibold">მაგალითები</h2>
        <ul className="flex flex-col gap-2">
          {examples.map((e) => (
            <li key={e.a} className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
              <span className="font-semibold tabular-nums">{e.a} ₾</span>
              <span className="text-slate-600 dark:text-slate-300"> → </span>
              <span>{e.words}</span>
            </li>
          ))}
        </ul>
      </section>

      <section lang="ka" aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className="text-xl font-semibold">ხშირი კითხვები</h2>
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="font-semibold">{f.q}</h3>
            <p className="mt-1 text-slate-700 dark:text-slate-300">{f.a}</p>
          </div>
        ))}
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <WordsTestsLink />
    </main>
  );
}
