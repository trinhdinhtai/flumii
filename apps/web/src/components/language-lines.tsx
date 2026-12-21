import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const LANGUAGES = {
  en: { tag: "EN", name: "Tiếng Anh" },
  vi: { tag: "VI", name: "Tiếng Việt" },
} as const;

/**
 * English and Vietnamese lines, each behind a small EN or VI tag in a
 * column of its own, so wrapped text stays in line with its first line.
 * Screen readers hear the language's name instead of the tag.
 */
export function LanguageLines({
  lines,
  className,
}: {
  lines: { lang: keyof typeof LANGUAGES; text: React.ReactNode; className?: string }[];
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-[auto_1fr] items-baseline gap-x-2 gap-y-1", className)}>
      {lines.map(({ lang, text, className }) => (
        <div key={lang} className="contents">
          <Badge
            variant="outline"
            aria-hidden
            className="h-4 w-6 px-0 text-[0.625rem] font-semibold tracking-wide text-muted-foreground"
          >
            {LANGUAGES[lang].tag}
          </Badge>
          <p lang={lang} className={className}>
            <span className="sr-only">{LANGUAGES[lang].name}: </span>
            {text}
          </p>
        </div>
      ))}
    </div>
  );
}
