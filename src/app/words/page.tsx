import { AmountToWords } from "../AmountToWords";
import { WordsHeading, WordsTestsLink } from "./WordsHeading";

export default function WordsPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <WordsHeading />
      <AmountToWords />
      <WordsTestsLink />
    </main>
  );
}
