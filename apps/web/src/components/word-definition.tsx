import { LanguageLines } from "@/components/language-lines";

/**
 * A Word's Definition, English above its Vietnamese translation, each
 * tagged with its language, as the
 * back of a Card shows it under the meaning: aligned left, with an amber rule
 * that sets it apart from the example below. Nothing when the Word has none.
 */
export function WordDefinition({
  word,
}: {
  word: { definition: string; definitionTranslation: string };
}) {
  if (!word.definition && !word.definitionTranslation) return null;
  return (
    <LanguageLines
      className="w-full border-l-2 border-primary py-0.5 pl-3 text-left"
      lines={[
        ...(word.definition ? [{ lang: "en" as const, text: word.definition }] : []),
        ...(word.definitionTranslation
          ? [{ lang: "vi" as const, text: word.definitionTranslation, className: "text-sm text-muted-foreground" }]
          : []),
      ]}
    />
  );
}
