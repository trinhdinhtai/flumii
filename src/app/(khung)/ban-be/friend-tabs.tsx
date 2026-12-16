"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * The tabs of the Bạn bè page, each its own address: Danh sách at /ban-be,
 * with its name box, and Lời mời at /ban-be/loi-moi, with `requestCount`
 * beside it.
 */
export function FriendTabs({ requestCount }: { requestCount?: ReactNode }) {
  const pathname = usePathname();
  const current = pathname.startsWith("/ban-be/loi-moi") ? "/ban-be/loi-moi" : "/ban-be";
  return (
    <Tabs value={current}>
      <TabsList aria-label="Bạn bè">
        <TabsTrigger value="/ban-be" nativeButton={false} render={<Link href="/ban-be" />} className="px-3">
          Danh sách
        </TabsTrigger>
        <TabsTrigger
          value="/ban-be/loi-moi"
          nativeButton={false}
          render={<Link href="/ban-be/loi-moi" />}
          className="px-3"
        >
          Lời mời
          {requestCount}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
