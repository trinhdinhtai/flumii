"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowLeft, Search } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useLookUp, WordSearch } from "@/components/word-search";
import { useTouchLayout } from "@/hooks/use-touch-layout";
import { cn } from "@/lib/utils";
import { SaveToListButton } from "@/app/tu-vung/word-list-controls";
import type { Notebook } from "./api/tu-dien/so-tay/route";
import { DictionaryEntry } from "./dictionary-entry";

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
        <ResponsiveDialogContent flush className="gap-0 overflow-hidden p-[7px] sm:max-w-3xl lg:top-[10dvh] lg:translate-y-0">
          <Dictionary onLeave={() => setOpen(false)} />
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
 * The search over what it found. On a wide screen the entry of the Word the
 * Learner is at stands beside the list, so the arrow keys alone read through
 * the matches; on a narrow one it takes the list's place, with a way back.
 */
function Dictionary({ onLeave }: { onLeave: () => void }) {
  const narrow = useTouchLayout();
  const [text, setText] = useState("");
  const [at, setAt] = useState<string | null>(null);
  const found = useLookUp(text);
  const { notebook, reload: reloadNotebook } = useNotebook();
  const entry = useRef<HTMLDivElement>(null);

  // Wide, the first match stands open until the Learner moves.
  const word = found.words.find((w) => w.id === at) ?? (narrow ? undefined : found.words[0]);
  async function onSaved() {
    await Promise.all([found.reload(), reloadNotebook()]);
  }
  const savedList = notebook?.lists[0];
  const shown = word && (
    <DictionaryEntry
      key={word.id}
      word={word}
      notebook={notebook}
      onSaved={onSaved}
      onLeave={onLeave}
    />
  );

  return (
    // One height for any list of matches, so it does not jump as they change.
    <div
      className={cn(
        "flex min-h-0 flex-col max-lg:h-[82dvh]",
        found.words.length > 0 && "lg:h-[min(38rem,80dvh)]",
      )}
    >
      <ResponsiveDialogHeader className="shrink-0 px-4 pt-2 pb-3 lg:px-5 lg:pt-5">
        <ResponsiveDialogTitle>Tra từ điển</ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      {narrow && shown ? (
        <>
          <div className="shrink-0 border-b px-2 pb-2">
            <Button variant="ghost" autoFocus onClick={() => setAt(null)}>
              <ArrowLeft aria-hidden />
              Kết quả cho “{text.trim()}”
            </Button>
          </div>
          {shown}
        </>
      ) : (
        <WordSearch
          text={text}
          onTextChange={(next) => {
            setText(next);
            setAt(null);
          }}
          found={found}
          current={narrow ? undefined : word?.id}
          onMove={narrow ? undefined : (w) => setAt(w.id)}
          onChoose={(w) => {
            setAt(w.id);
            // Wide, Enter on the Word already open goes to its save button.
            if (w.id === word?.id) entry.current?.querySelector<HTMLElement>("footer button")?.focus();
          }}
          action={
            savedList &&
            ((w) => (
              <SaveToListButton
                compact
                word={w}
                list={savedList}
                saved={w.listIds.includes(savedList.id)}
                onSaved={onSaved}
              />
            ))
          }
          beside={
            narrow ? undefined : (
              <div ref={entry} className="flex min-w-0 flex-1">
                {shown}
              </div>
            )
          }
        />
      )}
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
