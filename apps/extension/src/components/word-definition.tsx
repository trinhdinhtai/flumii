import type { PressedWord } from "@flumii/core";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** A Word's Definition, in English and in Vietnamese, folded until asked for. Nothing when it has none. */
export function WordDefinition({ word }: { word: Pick<PressedWord, "definition" | "definitionTranslation"> }) {
  if (!word.definition && !word.definitionTranslation) return null;
  return (
    <Collapsible>
      <CollapsibleTrigger
        render={<Button variant="ghost" size="sm" className="group -ml-2.5 text-muted-foreground" />}
      >
        Định nghĩa
        <ChevronDown
          data-icon="inline-end"
          aria-hidden
          className="transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-1 border-l-2 border-primary py-0.5 pl-3">
        {word.definition && (
          <p lang="en" className="text-pretty">
            {word.definition}
          </p>
        )}
        {word.definitionTranslation && (
          <p className="text-pretty text-muted-foreground">{word.definitionTranslation}</p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
