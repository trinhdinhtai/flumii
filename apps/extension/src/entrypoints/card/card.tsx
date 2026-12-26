import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { X } from "lucide-react";
import type { WordListSummary } from "@flumii/core";
import { writtenPart } from "@flumii/core/pressed-text";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Chosen } from "@/lib/card-port";
import { openSignIn, type LookUp } from "@/lib/flumii";
import { ask } from "@/lib/messages";
import { termToAdd } from "@/lib/sentence";
import { Meanings } from "./meanings";
import { NewWord } from "./new-word";
import type { CardPort } from "./port";

/**
 * What the text chosen on a web page means: looked up in the Dictionary as this
 * shows. Without `focus` it leaves that to the page until the Learner comes to the card.
 */
export function Card({
  chosen: { text, before, sentence },
  focus,
  port,
}: {
  chosen: Chosen;
  focus: boolean;
  port: CardPort;
}) {
  /** What is looked up: the text, then the term of the Word added last. */
  const [sought, setSought] = useState(text);
  const [answer, setAnswer] = useState<LookUp | null>(null);
  /** Bumped to ask again. */
  const [tries, setTries] = useState(0);
  /** The term to write a Word of, once the Learner asked to, and whether AI drafts it at once. */
  const [writing, setWriting] = useState<{ term: string; draft: boolean } | null>(null);
  /** Says a Word was added. */
  const [notice, setNotice] = useState("");
  /** What opened the form, for the focus to go back to. */
  const opener = useRef<Element | null>(null);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    let wanted = true;
    const show = (found: LookUp) => {
      if (wanted) setAnswer(found);
    };
    ask({ type: "look-up", text: sought }).then(show, () => show({ status: "unreachable" }));
    return () => {
      wanted = false;
    };
  }, [sought, tries]);

  function askAgain() {
    // The button that asked goes away, and the focus with it.
    card.current?.focus();
    setAnswer(null);
    setTries((count) => count + 1);
  }

  const takeLists = (lists: WordListSummary[]) =>
    setAnswer((now) => (now?.status === "found" ? { ...now, lists } : now));

  function closeForm() {
    // Shown again first: what is hidden takes no focus.
    flushSync(() => setWriting(null));
    if (opener.current instanceof HTMLElement) opener.current.focus();
  }

  // Back from signing in, in another tab.
  const signedOut = answer?.status === "signed-out";
  useEffect(() => {
    if (!signedOut) return;
    const back = () => {
      if (document.visibilityState === "visible") setTries((count) => count + 1);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [signedOut]);

  useEffect(() => {
    if (focus) card.current!.focus();
    // The frame got the focus, as by Tab: on to what is in it.
    const onFocus = () => {
      if (document.activeElement === document.body) card.current?.focus();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [focus]);

  // The page around it gives the card its height.
  useEffect(() => {
    const element = card.current!;
    const sizes = new ResizeObserver(() => port.post({ type: "height", height: element.offsetHeight + 2 }));
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [port]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") port.post({ type: "close", refocus: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [port]);

  return (
    <main
      ref={card}
      tabIndex={-1}
      role="dialog"
      aria-labelledby="title"
      className="relative bg-popover p-4 text-sm text-popover-foreground outline-none"
    >
      <h1 id="title" className="sr-only">
        Nghĩa của “<span lang="en">{sought}</span>”
      </h1>
      <p role="status" className="pr-8 not-empty:mb-3">
        {notice}
      </p>
      {/* Kept while the form takes its place, with what was opened in it. */}
      <div aria-live="polite" hidden={writing !== null} className="flex flex-col gap-3 pr-8">
        {answer === null && (
          <>
            <span className="sr-only">Đang tra nghĩa…</span>
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-5 w-48" />
          </>
        )}
        {answer?.status === "found" && (
          <Meanings
            text={sought}
            parts={answer.parts}
            accent={answer.accent}
            canDraftWords={answer.canDraftWords}
            lists={answer.lists}
            onWrite={(part, draft) => {
              opener.current = document.activeElement;
              setNotice("");
              const term = sought === text ? termToAdd(before, text, part) : writtenPart(sought, part);
              setWriting({ term, draft });
            }}
            onLists={takeLists}
            onSignedOut={() => {
              // What had the focus goes away.
              card.current?.focus();
              setAnswer({ status: "signed-out" });
            }}
          />
        )}
        {answer?.status === "signed-out" && (
          <div className="flex flex-col items-start gap-3">
            <p>Đăng nhập Flumii để tra và lưu từ.</p>
            <Button onClick={openSignIn}>Đăng nhập Flumii</Button>
          </div>
        )}
        {answer?.status === "unreachable" && (
          <div className="flex flex-col items-start gap-3">
            <p>Chưa tra được nghĩa. Hãy kiểm tra kết nối mạng rồi thử lại.</p>
            <Button variant="outline" onClick={askAgain}>
              Thử lại
            </Button>
          </div>
        )}
      </div>
      {writing !== null && answer?.status === "found" && (
        <NewWord
          term={writing.term}
          example={sentence}
          canDraft={answer.canDraftWords}
          draftOnOpen={writing.draft}
          lists={answer.lists}
          onLists={takeLists}
          onDone={(term, said) => {
            setWriting(null);
            setNotice(said);
            // Shown among what is found now, whatever term it was given.
            setSought(term);
            askAgain();
          }}
          onCancel={closeForm}
        />
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Đóng"
        className="absolute top-3 right-3 text-muted-foreground"
        onClick={() => port.post({ type: "close", refocus: true })}
      >
        <X aria-hidden />
      </Button>
    </main>
  );
}
