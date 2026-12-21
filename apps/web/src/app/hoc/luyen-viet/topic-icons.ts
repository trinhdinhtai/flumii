import {
  Briefcase,
  Bus,
  CloudSun,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Leaf,
  Palette,
  PartyPopper,
  Plane,
  ShoppingBag,
  Smile,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { WritingTopicKey } from "@flumii/core";

/**
 * The icon each Writing Prompt topic is shown with; the same icon as the
 * Vocabulary Topic it is closest to, where there is one.
 */
export const WRITING_TOPIC_ICONS: Record<WritingTopicKey, LucideIcon> = {
  "du-lich": Plane,
  "am-thuc": UtensilsCrossed,
  "van-phong": Briefcase,
  "nha-cua": House,
  "mua-sam": ShoppingBag,
  "truong-hoc": GraduationCap,
  "suc-khoe": HeartPulse,
  "thoi-tiet": CloudSun,
  "so-thich": Palette,
  "cong-nghe": Laptop,
  "giao-thong": Bus,
  "le-hoi": PartyPopper,
  "moi-truong": Leaf,
  "cam-xuc": Smile,
};
