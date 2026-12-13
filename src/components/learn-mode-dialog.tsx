"use client";

import Link from "next/link";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { ChevronRight, GraduationCap, List, Zap } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { MODES, type LessonMode } from "@/lib/lesson";
import { useTouchLayout } from "@/hooks/use-touch-layout";

const option =
  "group flex items-start gap-3 rounded-xl p-4 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50";

/** The default way to learn stands out: tinted, with a filled icon. */
const defaultOption = `${option} bg-primary/5 ring-2 ring-primary/50 hover:bg-primary/10`;
const otherOption = `${option} ring-1 ring-foreground/10 hover:bg-muted/60 hover:ring-primary/30`;

/** What the dialog says above its choices, when learning or practicing. */
const DESCRIPTIONS = {
  learn: "Chọn kiểu học từ mới cho chủ đề này.",
  practice: "Bạn đã học hết chủ đề này. Luyện lại để nhớ chắc hơn; lịch ôn tập không đổi.",
};

/**
 * A Curated Deck or a Word List as something to click: it opens a dialog
 * to choose how to learn its new Words, Ghi nhớ sâu or Học nhanh với
 * Flashcard, or how to practice the learned ones (Luyện lại). With
 * `listHref` it also leads to the Deck's list of Words. On phones and
 * upright tablets the choice is a drawer from the bottom instead.
 */
export function LearnModeDialog({
  topicName,
  href,
  practice = false,
  description = DESCRIPTIONS[practice ? "practice" : "learn"],
  listHref,
  className,
  children,
}: {
  /** The name of the Deck's Topic, or of the Word List. */
  topicName: string;
  /** The Learn Session page, or with `practice` the Luyện lại page. */
  href: string;
  /** Whether the choice is how to practice learned Words, not learn new ones. */
  practice?: boolean;
  /** What the dialog says above its choices, when not a Deck's. */
  description?: string;
  /** The Deck's page listing its Words, when the dialog should lead there. */
  listHref?: string;
  /** Classes of the clickable Deck. */
  className?: string;
  /** What the Deck shows before it is clicked. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  /** Bumped as the page is hidden, to start the dialog over. */
  const [instance, setInstance] = useState(0);
  // Next keeps a page's state when the Learner leaves it, so a dialog left
  // open by choosing a way to learn would be open again on Back. Closing
  // it as the page is hidden avoids that; a fresh dialog, rather than a
  // closed one, has no closing animation left to play once the page shows.
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setInstance((i) => i + 1);
    },
    [],
  );

  const touch = useTouchLayout();

  const name = (mode: LessonMode) => (practice ? MODES[mode].practiceName : MODES[mode].learnName);

  const choices = (
    <>
      <ul className="flex flex-col gap-3">
        <li>
          <Link href={href} className={defaultOption}>
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"
            >
              <GraduationCap className="size-4" />
            </span>
            <span className="flex flex-1 flex-col gap-1">
              <span className="font-medium">{name("sau")}</span>
              <span className="text-sm text-muted-foreground">{MODES.sau.detail}</span>
            </span>
            <ChevronRight aria-hidden className="mt-2 size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
        <li>
          <Link href={`${href}?mode=nhanh`} className={otherOption}>
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
            >
              <Zap className="size-4" />
            </span>
            <span className="flex flex-1 flex-col gap-1">
              <span className="font-medium">{name("nhanh")}</span>
              <span className="text-sm text-muted-foreground">{MODES.nhanh.detail}</span>
            </span>
            <ChevronRight aria-hidden className="mt-2 size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      </ul>
      {listHref && (
        <Link
          href={listHref}
          className={buttonVariants({ variant: "link", className: "self-center" })}
        >
          <List aria-hidden />
          Xem danh sách từ
        </Link>
      )}
    </>
  );

  if (touch) {
    return (
      <Drawer key={instance} open={open} onOpenChange={setOpen} showSwipeHandle>
        <DrawerTrigger className={className}>{children}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{topicName}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {choices}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog key={instance} open={open} onOpenChange={setOpen}>
      <DialogTrigger className={className}>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{topicName}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {choices}
      </DialogContent>
    </Dialog>
  );
}
