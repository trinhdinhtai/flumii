import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Chosen } from "@/lib/card-port";
import { openSignIn, type LookUp } from "@/lib/flumii";
import { ask } from "@/lib/messages";
import { Meanings } from "./meanings";
import type { CardPort } from "./port";

/** What `text`, chosen on a web page, means: looked up in the Dictionary as this shows. */
export function Card({ chosen: { text }, port }: { chosen: Chosen; port: CardPort }) {
  const [answer, setAnswer] = useState<LookUp | null>(null);
  /** Bumped to ask again. */
  const [tries, setTries] = useState(0);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    let wanted = true;
    const show = (found: LookUp) => {
      if (wanted) setAnswer(found);
    };
    ask({ type: "look-up", text }).then(show, () => show({ status: "unreachable" }));
    return () => {
      wanted = false;
    };
  }, [text, tries]);

  function askAgain() {
    // The button that asked goes away, and the focus with it.
    card.current?.focus();
    setAnswer(null);
    setTries((count) => count + 1);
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

  // The page around it gives the card its height.
  useEffect(() => {
    const element = card.current!;
    element.focus();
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
        Nghĩa của “<span lang="en">{text}</span>”
      </h1>
      <div aria-live="polite" className="flex flex-col gap-3 pr-8">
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
            text={text}
            parts={answer.parts}
            accent={answer.accent}
            lists={answer.lists}
            onLists={(lists) => setAnswer((now) => (now?.status === "found" ? { ...now, lists } : now))}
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
