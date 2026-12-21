import { UserRound } from "lucide-react";
import { NAMELESS_LEARNER } from "@flumii/core/learner-name";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * One letter for an avatar: a Vietnamese name ends with the given name,
 * so "Trịnh Đình Tài" is T. Null for a Learner without a name, whose
 * avatar is the same everywhere rather than a letter of their email or
 * of NAMELESS_LEARNER.
 */
export function initialOf(name: string) {
  const trimmed = name.trim();
  if (!trimmed || trimmed === NAMELESS_LEARNER) return null;
  const words = trimmed.split(/\s+/);
  return words[words.length - 1][0].toLocaleUpperCase("vi");
}

/** The tints of letter avatars, as Tailwind classes, one per globals.css pair. */
const TINTS = [
  "bg-avatar-1 text-avatar-1-foreground",
  "bg-avatar-2 text-avatar-2-foreground",
  "bg-avatar-3 text-avatar-3-foreground",
  "bg-avatar-4 text-avatar-4-foreground",
  "bg-avatar-5 text-avatar-5-foreground",
];

/** The tint of a letter avatar: the same for a name wherever it shows. */
export function tintOf(name: string) {
  let hash = 0;
  for (const char of name.trim()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length];
}

/**
 * A Learner's picture, or while there is none the initial of their name,
 * in one of the avatar tints, or a person icon when they have no name. `name` is their name as stored
 * or as learnerDisplayName gives it.
 */
export function LearnerAvatar({
  name,
  image,
  className,
  fallbackClassName,
}: {
  name: string;
  image?: string | null;
  className?: string;
  fallbackClassName?: string;
}) {
  const initial = initialOf(name);
  return (
    <Avatar className={className}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback
        className={cn(
          "font-medium",
          initial ? tintOf(name) : "bg-secondary text-secondary-foreground",
          fallbackClassName,
        )}
      >
        {initial ?? <UserRound aria-hidden className="size-[55%]" />}
      </AvatarFallback>
    </Avatar>
  );
}
