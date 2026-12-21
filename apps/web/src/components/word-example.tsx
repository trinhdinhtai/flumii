import { LanguageLines } from "@/components/language-lines";
import { markTerm } from "@/lib/example-term";

/**
 * A Word's example sentence with the Word in bold, underlined in amber
 * wherever it appears, so it reads as a mark, not a link.
 */
export function WordExample({ word }: { word: { example: string; term: string } }) {
  return markTerm(word.example, word.term).map((part, i) =>
    part.term ? (
      <mark key={i} className="bg-transparent font-semibold text-inherit underline decoration-primary decoration-2 underline-offset-4">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

/**
 * The Word in its example sentence, with the sentence in Vietnamese, each
 * tagged with its language, in a box. A part the Word does not have is left
 * out, and the box too when it has neither.
 */
export function ExampleBox({
  word,
}: {
  word: { example: string; term: string; exampleTranslation: string };
}) {
  if (!word.example && !word.exampleTranslation) return null;
  return (
    <LanguageLines
      className="w-full rounded-2xl bg-muted/60 px-4 py-3 text-left"
      lines={[
        ...(word.example
          ? [{ lang: "en" as const, text: <WordExample word={word} />, className: "font-medium" }]
          : []),
        ...(word.exampleTranslation
          ? [{ lang: "vi" as const, text: word.exampleTranslation, className: "text-sm text-muted-foreground" }]
          : []),
      ]}
    />
  );
}
