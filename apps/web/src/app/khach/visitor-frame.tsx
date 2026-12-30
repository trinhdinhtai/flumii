import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { signInPath } from "@/lib/return-path";
import { cn } from "@/lib/utils";

const FOCUS = "rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * The frame of the pages a Visitor can read: only links that need no
 * account, and signing in, which comes back to `address`. Pages put it
 * around themselves, as only they know their address: the proxy shows them
 * at the Learner's (lib/visitor-pages.ts).
 *
 * Its header is as tall as the bars of the Learner's frame, which what
 * sticks inside a page is set under: 3.5rem on phones and 3.75rem from
 * `md` up, and a pixel of border.
 */
export function VisitorFrame({ address, children }: { address: string; children: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-4 px-4 sm:gap-8 sm:px-6 md:h-15 md:px-10">
          <Link href="/" className={cn(FOCUS, "shrink-0")}>
            <Brand />
          </Link>
          <nav aria-label="Chính">
            <Link
              href="/ngu-phap"
              aria-current={address === "/ngu-phap" ? "page" : undefined}
              className={cn(FOCUS, "px-2 py-2 text-sm font-medium text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground")}
            >
              Ngữ pháp
            </Link>
          </nav>
          <Link href={signInPath(address)} className={cn(buttonVariants({ variant: "ghost" }), "ml-auto h-9 px-4")}>
            Đăng nhập
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6 md:px-10 md:pb-10">{children}</main>
      <footer className="border-t">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 text-sm text-muted-foreground sm:px-6 md:px-10">
          <Link href="/chinh-sach-quyen-rieng-tu" className={cn(FOCUS, "hover:text-foreground")}>
            Chính sách quyền riêng tư
          </Link>
        </div>
      </footer>
    </>
  );
}
