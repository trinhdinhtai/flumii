import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { SignOutButton } from "@/components/sign-out-button";

/** The frame of every Operator page, with an optional link back up. */
export function OperatorShell({
  back,
  children,
}: {
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Brand />
          <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            Quản lý nội dung
          </span>
        </div>
        <SignOutButton />
      </header>
      {back && (
        <Link
          href={back.href}
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-mb-6 -ml-2 self-start",
          })}
        >
          <ArrowLeft />
          {back.label}
        </Link>
      )}
      {children}
    </main>
  );
}
