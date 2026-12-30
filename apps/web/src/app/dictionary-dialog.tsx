"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import type { DictionaryWord } from "@flumii/core";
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
import { useNewWord } from "@/app/new-word-context";
import { NewWordProvider } from "@/app/new-word-provider";
import { SaveFoundWord } from "@/app/save-found-word";
import { useWordLists } from "@/app/use-word-lists";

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
  // The list the Dictionary was opened from, where a Word written goes first.
  const [fromList, setFromList] = useState<string | undefined>();
  const touch = useTouchLayout();

  const openDictionary = useCallback((listId?: string) => {
    setFromList(listId);
    setOpen(true);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      if (event.shiftKey || event.altKey) return;
      event.preventDefault();
      // One dialog at a time, this one included.
      if (!document.querySelector("[role=dialog], [role=alertdialog]")) openDictionary();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openDictionary]);

  return (
    <NewWordProvider canDraftWords={canDraftWords}>
      <DictionaryContext value={{ openDictionary }}>{children}</DictionaryContext>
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
                <Dictionary
                  listId={fromList}
                  onLeave={() => setOpen(false)}
                  listClassName="max-h-none min-h-0 flex-1"
                />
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
          <Dictionary
            listId={fromList}
            onLeave={() => setOpen(false)}
            listClassName="max-h-[min(32rem,64vh)]"
          />
        </CommandDialog>
      )}
    </NewWordProvider>
  );
}

/** Opens the Dictionary: as a search box where the header has room, else as an icon. */
export function DictionaryButton({ compact = false }: { compact?: boolean }) {
  const openDictionary = useOpenDictionary();
  // Not opened from a list; and a click's event is no list id.
  const open = () => openDictionary();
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
 * Calls `onLeave` as the form for a new Word, `listId` picked first, takes
 * its place.
 */
function Dictionary({
  listId,
  onLeave,
  listClassName,
}: {
  listId?: string;
  onLeave: () => void;
  listClassName?: string;
}) {
  const { lists, reload } = useWordLists();
  const { addWord, canDraftWords } = useNewWord();

  const saveMenu = useCallback(
    (word: DictionaryWord, update: (word: DictionaryWord) => void) =>
      lists && <SaveFoundWord word={word} lists={lists} reload={reload} update={update} />,
    [lists, reload],
  );

  return (
    <WordSearch
      action={saveMenu}
      listClassName={listClassName}
      onAddWord={(term, draft) => {
        // One dialog at a time.
        onLeave();
        addWord({ term, draft, listId });
      }}
      canDraft={canDraftWords}
    />
  );
}
