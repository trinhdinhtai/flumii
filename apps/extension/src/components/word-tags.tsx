import type { DictionaryWord } from "@flumii/core";
import { Badge } from "@/components/ui/badge";

/** As in the app: a filled, square tag, apart from the outlined pills to press. */
const TAG =
  "h-4.5 rounded-[5px] bg-foreground/10 px-1.5 text-[0.6875rem] leading-none font-medium text-foreground/80";

/** A Word's CEFR level, and whether it is learned or the Learner's own. */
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
