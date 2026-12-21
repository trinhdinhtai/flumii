"use client";

import { useState, useTransition } from "react";
import { Check, UserCheck, UserPlus, UserX, X } from "lucide-react";
import type { RelationshipStatus } from "@flumii/core/friendship";
import { Button } from "@/components/ui/button";
import { UnfriendButton } from "@/components/unfriend-button";
import {
  acceptFriendRequestAction,
  declineFriendRequestAction,
  sendFriendRequestAction,
  withdrawFriendRequestAction,
  type FriendActionResult,
} from "@/app/(khung)/ban-be/actions";

type Action = (learnerId: string) => Promise<FriendActionResult>;

/** The Relationship Status each action leaves, once it succeeds. */
const STATUS_AFTER = new Map<Action, RelationshipStatus>([
  [sendFriendRequestAction, "sent"],
  [acceptFriendRequestAction, "friends"],
  [declineFriendRequestAction, "none"],
  [withdrawFriendRequestAction, "none"],
]);

/**
 * What the Learner looking can do about another Learner, by their
 * Relationship Status: Kết bạn, Chấp nhận or Từ chối, Huỷ lời mời, or
 * Bạn bè, which only says where things stand, with Huỷ kết bạn.
 */
export function RelationshipButton({
  learnerId,
  name,
  status,
  size = "default",
  canUnfriend = true,
  quiet = false,
  onStatusChange,
}: {
  learnerId: string;
  /** The other Learner's name, for screen readers. */
  name: string;
  status: RelationshipStatus;
  size?: "default" | "sm";
  /** Whether a friend comes with Huỷ kết bạn; a list kept short leaves it out. */
  canUnfriend?: boolean;
  /**
   * Whether Kết bạn steps back to an outline button: in a list of many,
   * where amber would mark every row (DESIGN.md, The One Amber Rule).
   */
  quiet?: boolean;
  /** Told the new status once an action succeeds, for a list that keeps its own. */
  onStatusChange?: (status: RelationshipStatus) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [running, setRunning] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run(action: Action) {
    setError(null);
    setRunning(() => action);
    startTransition(async () => {
      const result = await action(learnerId);
      setError(result.error);
      if (!result.error) onStatusChange?.(STATUS_AFTER.get(action)!);
    });
  }

  /** The label of the button for `action`: `busy` while it runs. */
  const label = (action: Action, idle: string, busy: string) =>
    pending && running === action ? busy : idle;

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap gap-2">
        {status === "none" && (
          <Button
            size={size}
            variant={quiet ? "outline" : "default"}
            disabled={pending}
            onClick={() => run(sendFriendRequestAction)}
            aria-label={`Kết bạn với ${name}`}
          >
            <UserPlus aria-hidden />
            {label(sendFriendRequestAction, "Kết bạn", "Đang gửi…")}
          </Button>
        )}
        {status === "received" && (
          <>
            <Button
              size={size}
              disabled={pending}
              onClick={() => run(acceptFriendRequestAction)}
              aria-label={`Chấp nhận lời mời của ${name}`}
            >
              <Check aria-hidden />
              {label(acceptFriendRequestAction, "Chấp nhận", "Đang chấp nhận…")}
            </Button>
            <Button
              size={size}
              variant="outline"
              disabled={pending}
              onClick={() => run(declineFriendRequestAction)}
              aria-label={`Từ chối lời mời của ${name}`}
            >
              <X aria-hidden />
              {label(declineFriendRequestAction, "Từ chối", "Đang từ chối…")}
            </Button>
          </>
        )}
        {status === "sent" && (
          <Button
            size={size}
            variant="outline"
            disabled={pending}
            onClick={() => run(withdrawFriendRequestAction)}
            aria-label={`Huỷ lời mời đã gửi tới ${name}`}
          >
            <UserX aria-hidden />
            {label(withdrawFriendRequestAction, "Huỷ lời mời", "Đang huỷ…")}
          </Button>
        )}
        {status === "friends" && (
          <>
            <Button size={size} variant="secondary" aria-disabled className="pointer-events-none">
              <UserCheck aria-hidden />
              Bạn bè
            </Button>
            {canUnfriend && <UnfriendButton learnerId={learnerId} name={name} size={size} />}
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
