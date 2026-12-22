import type { DictionaryWord } from "@flumii/core";
import { Badge } from "@/components/ui/badge";

/**
 * What a card says of its Word beside the term: a filled, square tag, apart
 * from the outlined pills to press. Its fill shows on a chosen card too.
 */
const TAG =
  "h-4.5 rounded-[5px] bg-foreground/10 px-1.5 text-[0.6875rem] leading-none font-medium text-foreground/80";

/** What sets a Word found in the Dictionary apart: its CEFR level, and whether it is learned or the Learner's own. */
export function WordTags({ word }: { word: Pick<DictionaryWord, "level" | "learned" | "personal"> }) {
  return (
    <>
      {word.level && (
        <Badge variant="secondary" className={TAG}>
          <span className="sr-only">Trình độ </span>
          {word.level}
        </Badge>
      )}
      {word.learned && (
        <Badge variant="secondary" className={TAG}>
          Đã học
        </Badge>
      )}
      {word.personal && (
        <Badge variant="secondary" className={TAG}>
          Từ tự thêm
        </Badge>
      )}
    </>
  );
}
