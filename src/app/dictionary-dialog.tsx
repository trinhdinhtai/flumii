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
import type { DictionaryWord, WordListSummary } from "@/core";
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
import { SaveWordMenu } from "@/app/tu-vung/word-list-controls";

const OpenContext = createContext<() => void>(() => {});

/** Opens the Dictionary over the page, from anywhere in the frame. */
export function useOpenDictionary() {
  return use(OpenContext);
}

/**
 * The Dictionary (Từ điển), over whatever page the Learner is on: opened by
 * a DictionaryButton in the frame's header, with Ctrl K, or by a page that
 * calls useOpenDictionary.
 */
export function DictionaryProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const touch = useTouchLayout();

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
    </OpenContext>
  );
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
    <WordSearch action={saveMenu} listClassName={listClassName} />
  );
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
