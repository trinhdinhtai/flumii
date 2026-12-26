import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { WordLookUp } from "@/components/look-up/word-look-up";
import { Button } from "@/components/ui/button";
import type { Chosen } from "@/lib/card-port";
import type { CardPort } from "./port";

/**
 * What the text chosen on a web page means, in the frame beside it. Without
 * `focus` it leaves that to the page until the Learner comes to the card.
 */
export function Card({ chosen, focus, port }: { chosen: Chosen; focus: boolean; port: CardPort }) {
  const card = useRef<HTMLElement>(null);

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
      <WordLookUp chosen={chosen} titleId="title" container={card} />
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
