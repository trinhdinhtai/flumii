"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { DICTIONARY_PATH, dictionaryWordPath, DICTIONARY_SEARCH_ID } from "@/app/tu-vung-labels";
import { buttonVariants } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WordSearch } from "@/components/word-search";

const HEADER_SEARCH_ID = "tra-tu-header";

/**
 * Looks up a Word from any page in the frame: the Word chosen opens on the
 * Từ điển page, which has the same box and so goes without this one. Shown
 * from `lg` up; WordSearchLink stands in for it below. Ctrl K goes to
 * whichever of them the page has.
 */
export function HeaderWordSearch() {
  const [text, setText] = useState("");
  const router = useRouter();
  const onDictionary = usePathname() === DICTIONARY_PATH;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      if (event.shiftKey || event.altKey) return;
      // A dialog keeps the focus, and the page under it stays.
      if (document.querySelector("[role=dialog], [role=alertdialog]")) return;
      event.preventDefault();
      const box = document.getElementById(onDictionary ? DICTIONARY_SEARCH_ID : HEADER_SEARCH_ID);
      // Below `lg` the header's box is there but not shown.
      if (box?.checkVisibility()) box.focus();
      else router.push(DICTIONARY_PATH);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDictionary, router]);

  if (onDictionary) return null;
  return (
    <div className="hidden w-64 lg:block">
      <WordSearch
        id={HEADER_SEARCH_ID}
        text={text}
        onTextChange={setText}
        chosen={false}
        onChoose={(word) => {
          setText("");
          router.push(dictionaryWordPath(word));
        }}
        placeholder="Tra từ…"
        hint={<Kbd className="pointer-coarse:hidden">Ctrl K</Kbd>}
        className="h-9"
        listClassName="w-96"
      />
    </div>
  );
}

/** The way to the Từ điển page where the header has no room for the box. */
export function WordSearchLink() {
  if (usePathname() === DICTIONARY_PATH) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href={DICTIONARY_PATH}
            aria-label="Tra từ"
            className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "lg:hidden" })}
          />
        }
      >
        <Search aria-hidden className="size-5" />
      </TooltipTrigger>
      <TooltipContent>Tra từ</TooltipContent>
    </Tooltip>
  );
}
