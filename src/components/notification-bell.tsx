"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { bellAction, markNotificationsReadAction } from "@/app/notification-actions";
import { FadeScrollArea } from "@/components/fade-scroll-area";
import { LearnerAvatar } from "@/components/learner-avatar";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** A Notification as the bell lists it, worded and timed on the server. */
export type BellNotification = {
  id: string;
  /** Who it is about, as learnerDisplayName gives it. */
  name: string;
  image: string | null;
  /** What happened, after the name: "đã gửi cho bạn lời mời kết bạn". */
  text: string;
  /** Where clicking it leads. */
  href: string;
  /** How long ago, such as "5 phút trước". */
  ago: string;
  read: boolean;
};

/** What the bell shows: the newest Notifications and how many are unread. */
export type Bell = { notifications: BellNotification[]; unreadCount: number };

/**
 * The bell with the number of unread Notifications. Opening it lists the
 * newest and marks them all read; those that were new stay marked as new
 * while the list is open. The frame keeps the bell from page to page, so
 * it asks the server again on each new page.
 */
export function NotificationBell({ bell, className }: { bell: Bell; className?: string }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(bell);
  // The server rendered the frame again, after a change to friends: show it.
  const [rendered, setRendered] = useState(bell);
  if (bell !== rendered) {
    setRendered(bell);
    setShown(bell);
  }

  const pathname = usePathname();
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    let current = true;
    bellAction().then(
      (fresh) => current && setShown(fresh),
      () => {}, // Offline or signed out: keep what is shown.
    );
    return () => {
      current = false;
    };
  }, [pathname]);

  const { notifications } = shown;
  const unread = shown.unreadCount;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next && unread > 0) {
      setShown((s) => ({ ...s, unreadCount: 0 }));
      markNotificationsReadAction().catch(() =>
        // Not marked read after all: the count comes back.
        setShown((s) => ({ ...s, unreadCount: unread })),
      );
    }
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "relative data-popup-open:bg-muted",
          className,
        )}
      >
        <Bell aria-hidden className="size-5" />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] leading-none font-medium text-primary-foreground tabular-nums"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] gap-0 p-0">
        <PopoverTitle className="px-4 py-3 text-sm font-semibold">Thông báo</PopoverTitle>
        {notifications.length === 0 ? (
          <Empty className="border-t p-6 md:p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Bell aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Chưa có thông báo nào</EmptyTitle>
              <EmptyDescription>
                Khi có người mời bạn kết bạn hoặc chấp nhận lời mời của bạn, bạn sẽ thấy ở đây.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <FadeScrollArea className="max-h-[min(28rem,70vh)] border-t">
            <ul>
              {notifications.map((n) => (
                <li key={n.id} className="border-b last:border-b-0">
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-start gap-3 px-4 py-2.5 outline-none hover:bg-muted focus-visible:bg-muted",
                      !n.read && "bg-muted/60",
                    )}
                  >
                    <LearnerAvatar name={n.name} image={n.image} className="mt-0.5 size-8" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm leading-snug">
                        <span className="font-medium">{n.name}</span> {n.text}
                        {!n.read && <span className="sr-only"> (mới)</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">{n.ago}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </FadeScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
}
