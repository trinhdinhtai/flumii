import "server-only";
import type { Bell } from "@/components/notification-bell";
import type { Notification } from "@flumii/core";
import { timeAgo } from "@/lib/time-ago";
import { core } from "./core";

/** What each type of Notification says after the name, and where it leads. */
const KINDS: Record<Notification["type"], { text: string; href: string }> = {
  friend_request: { text: "đã gửi cho bạn lời mời kết bạn", href: "/ban-be/loi-moi" },
  friend_request_accepted: { text: "đã chấp nhận lời mời kết bạn của bạn", href: "/ban-be" },
};

/** What the bell shows `learnerId`: their newest Notifications, worded, and how many are unread. */
export async function loadBell(learnerId: string): Promise<Bell> {
  const [notifications, unreadCount] = await Promise.all([
    core.notifications(learnerId),
    core.unreadNotificationCount(learnerId),
  ]);
  const now = new Date();
  return {
    notifications: notifications.map((n) => ({
      id: n.id,
      name: n.learner?.name ?? "Flumii",
      image: n.learner?.image ?? null,
      ...KINDS[n.type],
      ago: timeAgo(n.createdAt, now),
      read: n.read,
    })),
    unreadCount,
  };
}
