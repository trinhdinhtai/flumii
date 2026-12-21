"use client";

import { useState } from "react";
import { Ellipsis, UserMinus } from "lucide-react";
import { UnfriendDialog } from "@/components/unfriend-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** The ⋯ menu on a row of the friend list, holding Huỷ kết bạn. */
export function FriendMenu({ learnerId, name }: { learnerId: string; name: string }) {
  const [unfriending, setUnfriending] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Tuỳ chọn với ${name}`} />}
        >
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onClick={() => setUnfriending(true)}>
            <UserMinus aria-hidden />
            Huỷ kết bạn
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <UnfriendDialog
        learnerId={learnerId}
        name={name}
        open={unfriending}
        onOpenChange={setUnfriending}
      />
    </>
  );
}
