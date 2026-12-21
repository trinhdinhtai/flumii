"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { profilePath } from "@/app/nguoi-hoc/profile-path";

/** How long to wait on the clipboard before copying another way. */
const CLIPBOARD_WAIT_MS = 1500;

/**
 * Copies `input`'s text: through the clipboard, else the way older browsers
 * do, from the selected text. A clipboard that is blocked may never answer,
 * so it is given only a moment.
 */
async function copyFrom(input: HTMLInputElement) {
  try {
    const wrote = navigator.clipboard
      .writeText(input.value)
      .then(() => true)
      .catch(() => false);
    const waited = new Promise<boolean>((resolve) =>
      window.setTimeout(() => resolve(false), CLIPBOARD_WAIT_MS),
    );
    if (await Promise.race([wrote, waited])) return true;
  } catch {
    // No clipboard at all: copy from the selection below.
  }
  input.select();
  return document.execCommand("copy");
}

/**
 * Shares the link to a Profile: a popover shows the link to copy, with the
 * device's share sheet where there is one. The link stays shown to copy by
 * hand when copying fails.
 */
export function ShareProfileButton({
  learnerId,
  name,
  isSelf,
}: {
  learnerId: string;
  name: string;
  isSelf: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function onOpenChange(open: boolean) {
    if (!open) return;
    setUrl(new URL(profilePath(learnerId), window.location.origin).toString());
    setCanShare(typeof navigator.share === "function");
    setCopied(null);
  }

  async function copy() {
    if (!input.current) return;
    const done = await copyFrom(input.current);
    setCopied(done);
    if (!done) input.current.select();
  }

  async function share() {
    const title = isSelf ? "Hồ sơ của tôi trên Flumii" : `Hồ sơ của ${name} trên Flumii`;
    try {
      await navigator.share({ title, url });
    } catch {
      // Closing the share sheet, or a share that failed: the link is still here to copy.
    }
  }

  return (
    <Popover onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button variant="outline" />}>
        <Share2 aria-hidden />
        Chia sẻ hồ sơ
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <PopoverTitle className="font-semibold">Chia sẻ hồ sơ</PopoverTitle>
        <PopoverDescription>
          Ai đã đăng nhập Flumii cũng mở được link này.
        </PopoverDescription>
        <div className="flex gap-2">
          <Input
            ref={input}
            readOnly
            value={url}
            aria-label="Link hồ sơ"
            onFocus={(event) => event.currentTarget.select()}
          />
          <Button onClick={copy} className="shrink-0">
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Đã chép" : "Sao chép"}
          </Button>
        </div>
        <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
          {copied === false && "Không tự sao chép được. Link đã được chọn, hãy sao chép bằng tay."}
        </p>
        {canShare && (
          <Button variant="outline" onClick={share}>
            <Share2 aria-hidden />
            Chia sẻ qua ứng dụng khác
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
