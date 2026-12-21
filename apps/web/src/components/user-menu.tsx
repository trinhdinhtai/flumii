"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronsUpDown, LogOut, Settings, SquarePen, UserRound, Users } from "lucide-react";
import { LearnerAvatar } from "@/components/learner-avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export type MenuUser = { name: string; email: string; image?: string | null };

/**
 * What to call the user: their name, or failing that the start of their
 * email. Only for the Learner's own menu; others see learnerDisplayName,
 * which never uses the email.
 */
function displayName(user: MenuUser) {
  return user.name.trim() || user.email.split("@")[0];
}

function UserAvatar({ user, className }: { user: MenuUser; className?: string }) {
  return <LearnerAvatar name={user.name} image={user.image} className={className} />;
}

/**
 * The signed-in account and what belongs to it, Hồ sơ của tôi, Cài đặt and
 * Đăng xuất, in one menu: in the sidebar a row with the avatar, name and
 * email; on phones the avatar alone, at the top right. With `friends` it
 * also leads to Bạn bè, for phones, which have no sidebar. With `operator` it
 * leads to the Operator pages too.
 */
export function UserMenu({
  user,
  profileHref,
  friends,
  operator = false,
  compact = false,
}: {
  user: MenuUser;
  /** Where the Learner's own Profile is. */
  profileHref: string;
  /** How many Friend Requests wait for an answer, shown beside Bạn bè. */
  friends?: { requestCount: number };
  /** Whether the account is an Operator, who also gets Quản lý. */
  operator?: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const name = displayName(user);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Tài khoản của ${name}`}
        className={cn(
          "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          compact
            ? "rounded-full"
            : "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-sidebar-accent data-popup-open:bg-sidebar-accent",
        )}
      >
        <UserAvatar user={user} className={compact ? "size-9" : undefined} />
        {!compact && (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      {/* A hairline sets it off, without a drop shadow (DESIGN.md). */}
      <DropdownMenuContent
        side={compact ? "bottom" : "top"}
        align={compact ? "end" : "start"}
        sideOffset={8}
        className="w-64 shadow-none"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 font-normal">
            <UserAvatar user={user} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-foreground">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href={profileHref} />} className="gap-2 px-2 py-1.5">
          <UserRound aria-hidden />
          Hồ sơ của tôi
        </DropdownMenuItem>
        {friends && (
          <DropdownMenuItem render={<Link href="/ban-be" />} className="gap-2 px-2 py-1.5">
            <Users aria-hidden />
            Bạn bè
            {friends.requestCount > 0 && (
              <Badge className="ml-auto px-1.5 tabular-nums">
                {friends.requestCount}
                <span className="sr-only"> lời mời kết bạn đang chờ</span>
              </Badge>
            )}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem render={<Link href="/hoc/cai-dat" />} className="gap-2 px-2 py-1.5">
          <Settings aria-hidden />
          Cài đặt
        </DropdownMenuItem>
        {operator && (
          <DropdownMenuItem render={<Link href="/quan-ly" />} className="gap-2 px-2 py-1.5">
            <SquarePen aria-hidden />
            Quản lý
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={signingOut}
          onClick={signOut}
          className="gap-2 px-2 py-1.5"
        >
          <LogOut aria-hidden />
          {signingOut ? "Đang đăng xuất…" : "Đăng xuất"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
