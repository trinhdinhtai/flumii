"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Hourglass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatInterval } from "@flumii/core/interval";
import { RoundXp } from "./round-xp";

/**
 * Shown when every Card left today waits for its learning step: how long
 * until the first comes back, which then shows by itself, and Ôn luôn for a
 * Learner who would rather not wait. Give it a new `key` with each `nextIn`.
 */
export function WaitingScreen({
  count,
  nextIn,
  aheadHref,
}: {
  count: number;
  /** How long until the first Card is due, in milliseconds. */
  nextIn: number;
  /** This page with the waiting Cards due already. */
  aheadHref: string;
}) {
  const router = useRouter();
  const [left, setLeft] = useState(nextIn);
  const [refreshing, startRefresh] = useTransition();

  useEffect(() => {
    // By the clock, not by ticks: a tab in the background ticks slowly.
    const dueAt = Date.now() + nextIn;
    const timer = window.setInterval(() => setLeft(dueAt - Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [nextIn]);

  // `left` goes on falling below zero, so a refresh that failed is tried again.
  useEffect(() => {
    if (left <= 0 && !refreshing) startRefresh(() => router.refresh());
  }, [left, refreshing, router]);

  const wait = formatInterval(left);
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Hourglass className="size-12 text-primary" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">Còn {count} thẻ chờ ôn lại</h1>
      <RoundXp />
      <p className="max-w-xs text-muted-foreground">
        {count === 1 ? "Thẻ" : "Thẻ đầu tiên"} sẽ hiện lại sau {wait}. Đợi một chút rồi ôn sẽ giúp
        bạn nhớ lâu hơn.
      </p>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <Link href="/" className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
          Về trang chủ
        </Link>
        <Link
          href={aheadHref}
          replace
          className={buttonVariants({ variant: "outline", size: "lg", className: "h-11 px-6" })}
        >
          Ôn luôn
        </Link>
      </div>
    </section>
  );
}
