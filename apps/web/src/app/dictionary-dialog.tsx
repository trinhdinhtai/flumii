"use client";

import { use, useCallback, useEffect, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import type { DictionaryWord, WordListSummary } from "@flumii/core";
import { Button } from "@/components/ui/button";
import { CommandDialog } from "@/components/ui/command";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerVirtualKeyboardProvider,
} from "@/components/ui/drawer";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WordSearch } from "@/components/word-search";
import { useTouchLayout } from "@/hooks/use-touch-layout";
import { DictionaryContext, useOpenDictionary } from "@/app/dictionary-context";
import { NewWordDialog } from "@/app/tu-vung/personal-word-controls";
import { SaveWordMenu } from "@/app/tu-vung/word-list-controls";

/**
 * The Dictionary (Từ điển), over whatever page the Learner is on: opened by
 * a DictionaryButton in the frame's header, with Ctrl K, or by a page that
 * calls useOpenDictionary. A term it does not find can be written, or with
 * `canDraftWords` drafted by AI, as a Personal Word in a form over the page.
 */
export function DictionaryProvider({
  children,
  canDraftWords,
}: {
  children: ReactNode;
  canDraftWords: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [newWord, setNewWord] = useState<{ term: string; draft: boolean; n: number } | null>(null);
  const [newWordOpen, setNewWordOpen] = useState(false);
  const touch = useTouchLayout();

  const addWord = useCallback((term: string, draft: boolean) => {
    // One dialog at a time: the form takes the Dictionary's place.
    setOpen(false);
    setNewWord((last) => ({ term, draft, n: (last?.n ?? 0) + 1 }));
    setNewWordOpen(true);
  }, []);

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
    <DictionaryContext
      value={{ openDictionary: () => setOpen(true), addWord, canDraftWords }}
    >
      {children}
      {newWord && (
        <NewWordForm
          // A new form each time it is asked for.
          key={newWord.n}
          open={newWordOpen}
          onOpenChange={setNewWordOpen}
          term={newWord.term}
          draft={newWord.draft}
          canDraft={canDraftWords}
        />
      )}
      {touch ? (
        <Drawer open={open} onOpenChange={setOpen} showSwipeHandle>
          {/* Else iOS scrolls the page to show the box, and the box with it off the top. */}
          <DrawerVirtualKeyboardProvider>
            <DrawerContent>
              <DrawerHeader className="pb-2">
                <DrawerTitle>Tra từ điển</DrawerTitle>
              </DrawerHeader>
              {/* One height, so the box stays put; over a keyboard the list gives way. */}
              <div className="flex h-[78dvh] min-h-0 flex-col px-2">
                <Dictionary listClassName="max-h-none min-h-0 flex-1" />
              </div>
            </DrawerContent>
          </DrawerVirtualKeyboardProvider>
        </Drawer>
      ) : (
        <CommandDialog
          open={open}
          onOpenChange={setOpen}
          title="Tra từ điển"
          description="Gõ từ tiếng Anh để tìm kiếm và lưu vào sổ tay."
          className="top-[12vh] sm:max-w-2xl"
        >
          <Dictionary listClassName="max-h-[min(32rem,64vh)]" />
        </CommandDialog>
      )}
    </DictionaryContext>
  );
}

/** NewWordDialog with the Learner's lists to save to. */
function NewWordForm(
  props: Omit<React.ComponentProps<typeof NewWordDialog>, "lists">,
) {
  const { lists } = useWordLists();
  return <NewWordDialog {...props} lists={lists} />;
}

/** Opens the Dictionary: as a search box where the header has room, else as an icon. */
export function DictionaryButton({ compact = false }: { compact?: boolean }) {
  const open = useOpenDictionary();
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

/** The search, each Word it finds with a menu to save it to any Word List. */
function Dictionary({ listClassName }: { listClassName?: string }) {
  const { lists, reload } = useWordLists();
  const { addWord, canDraftWords } = useDictionaryActions();

  const saveMenu = useCallback(
    (word: DictionaryWord, update: (word: DictionaryWord) => void) =>
      lists && (
        <SaveWordMenu
          word={word}
          lists={lists}
          holding={word.listIds}
          onSaved={(listId, into) => {
            const others = word.listIds.filter((id) => id !== listId);
            update({ ...word, listIds: into ? [...others, listId] : others });
            // A list made just now has to be fetched for its name.
            if (!lists.some((list) => list.id === listId)) void reload();
          }}
        />
      ),
    [lists, reload],
  );

  return (
    <WordSearch
      action={saveMenu}
      listClassName={listClassName}
      onAddWord={addWord}
      canDraft={canDraftWords}
    />
  );
}

/** What the provider around offers. */
function useDictionaryActions() {
  return use(DictionaryContext);
}

/** The Learner's Word Lists, null until they are here. */
function useWordLists() {
  const [lists, setLists] = useState<WordListSummary[] | null>(null);
  const reload = useCallback(async () => {
    const response = await fetch("/api/tu-dien/so-tay").catch(() => null);
    if (response?.ok) setLists(await response.json());
  }, []);
  useEffect(() => {
    // Set only once the answer is here, not in the effect itself.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);
  return { lists, reload };
}
