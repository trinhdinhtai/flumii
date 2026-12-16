"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Search } from "lucide-react";
import type { DictionaryWord } from "@/core";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WordSearch } from "@/components/word-search";
import { SaveWordMenu } from "@/app/tu-vung/word-list-controls";
import type { Notebook } from "./api/tu-dien/so-tay/route";

const OpenContext = createContext<() => void>(() => {});

/**
 * The Dictionary (Từ điển), over whatever page the Learner is on: opened by
 * a DictionaryButton in the frame's header, or with Ctrl K.
 */
export function DictionaryProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      if (event.shiftKey || event.altKey) return;
      event.preventDefault();
      // One dialog at a time, this one included.
      if (!document.querySelector("[role=dialog], [role=alertdialog]")) setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <OpenContext value={() => setOpen(true)}>
      {children}
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        {/* Its padding is the frame the dialog draws inside itself; the parts bring their own. */}
        <ResponsiveDialogContent flush className="gap-0 overflow-hidden p-[7px] sm:max-w-xl lg:top-[10dvh] lg:translate-y-0">
          <Dictionary />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </OpenContext>
  );
}

/** Opens the Dictionary: as a search box where the header has room, else as an icon. */
export function DictionaryButton({ compact = false }: { compact?: boolean }) {
  const open = use(OpenContext);
  return (
    <>
      {!compact && (
        <Button
          variant="outline"
          onClick={open}
          aria-keyshortcuts="Control+K"
          className="hidden h-9 w-64 justify-start font-normal text-muted-foreground lg:flex"
        >
          <Search aria-hidden />
          Tra từ…
          <Kbd aria-hidden className="ml-auto pointer-coarse:hidden">
            Ctrl K
          </Kbd>
        </Button>
      )}
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Tra từ"
              onClick={open}
              className="lg:hidden"
            />
          }
        >
          <Search aria-hidden className="size-5" />
        </TooltipTrigger>
        <TooltipContent>Tra từ</TooltipContent>
      </Tooltip>
    </>
  );
}

/**
 * The search, each Word it finds with a menu to save it to any Word List.
 * The dialog hangs from its top and is only as tall as what it shows; the
 * drawer keeps one height, so its box stays put above the keyboard.
 */
function Dictionary() {
  const { notebook, reload } = useNotebook();

  function saved(word: DictionaryWord, listId: string, into: boolean): DictionaryWord {
    // A list made just now has to be fetched for its name.
    if (!notebook?.lists.some((list) => list.id === listId)) void reload();
    const others = word.listIds.filter((id) => id !== listId);
    return { ...word, listIds: into ? [...others, listId] : others };
  }

  return (
    <div className="flex min-h-0 flex-col max-lg:h-[82dvh] lg:max-h-[min(40rem,80dvh)]">
      <ResponsiveDialogHeader className="shrink-0 px-4 pt-2 pb-3 lg:px-5 lg:pt-5">
        <ResponsiveDialogTitle>Tra từ điển</ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      <WordSearch
        accent={notebook?.accent}
        action={(word, update) =>
          notebook && (
            <SaveWordMenu
              word={word}
              lists={notebook.lists}
              holding={word.listIds}
              onSaved={(listId, into) => update(saved(word, listId, into))}
            />
          )
        }
      />
    </div>
  );
}

/** The Learner's accent and Word Lists, null until they are here. */
function useNotebook() {
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const reload = useCallback(async () => {
    const response = await fetch("/api/tu-dien/so-tay").catch(() => null);
    if (response?.ok) setNotebook(await response.json());
  }, []);
  useEffect(() => {
    // Set only once the answer is here, not in the effect itself.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);
  return { notebook, reload };
}
