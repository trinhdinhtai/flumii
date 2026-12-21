import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Activity, BookOpen, CalendarDays, Clock, Flame, Leaf } from "lucide-react";
import { LearnerAvatar } from "@/components/learner-avatar";
import { PageSkeleton } from "@/components/loading";
import { RelationshipButton } from "@/components/relationship-button";
import { Badge } from "@/components/ui/badge";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { lastActiveLabel, studyTimeParts } from "./labels";
import { ShareProfileButton } from "./share-profile-button";
import { EditProfileButton } from "./edit-profile-button";
import { NAMELESS_LEARNER } from "@flumii/core/learner-name";

export const metadata: Metadata = { title: "Hồ sơ · Flumii" };

type Props = PageProps<"/nguoi-hoc/[id]">;

/**
 * A Learner's Profile, which every signed-in Learner may see: their
 * picture, name, when they joined and last studied, Streak, Word đã học,
 * total lá and Study Time.
 */
export default function ProfilePage({ params }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col">
      <Suspense fallback={<PageSkeleton />}>
        <ProfileView params={params} />
      </Suspense>
    </div>
  );
}

async function ProfileView({ params }: { params: Props["params"] }) {
  const [{ id }, { learner }] = await Promise.all([params, requireLearner()]);
  const profile = await core.profile(learner.id, id);
  if (!profile) notFound();

  const joined = new Intl.DateTimeFormat("vi-VN", {
    timeZone: learner.timezone,
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(profile.joinedAt);
  const lastActive = lastActiveLabel(profile.lastActiveAt, new Date(), learner.timezone);
  const studyTime = studyTimeParts(profile.studySeconds);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <LearnerAvatar
          name={profile.name}
          image={profile.image}
          className="size-18"
          fallbackClassName="text-2xl"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{profile.name}</h1>
            {profile.isSelf && <Badge>Bạn</Badge>}
          </div>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays aria-hidden className="size-4" />
            Tham gia ngày {joined}
          </p>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Activity aria-hidden className="size-4" />
            {lastActive}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {profile.relationship && (
          <RelationshipButton
            learnerId={profile.learnerId}
            name={profile.name}
            status={profile.relationship}
          />
        )}
        {profile.isSelf && (
          <EditProfileButton
            name={profile.name === NAMELESS_LEARNER ? "" : profile.name}
            image={profile.image}
            canUpload={core.canUploadAvatar()}
          />
        )}
        <ShareProfileButton
          learnerId={profile.learnerId}
          name={profile.name}
          isSelf={profile.isSelf}
        />
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <Stat icon={<Flame aria-hidden className="size-4 text-primary" />} label="Chuỗi ngày học">
          {profile.streak}
          <span className="ml-1.5 text-sm font-normal text-muted-foreground">ngày</span>
        </Stat>
        <Stat icon={<BookOpen aria-hidden className="size-4 text-primary" />} label="Từ đã học">
          {profile.learnedWordCount}
        </Stat>
        <Stat icon={<Leaf aria-hidden className="size-4 text-primary" />} label="Tổng lá">
          {profile.totalXp}
          <span className="ml-1.5 text-sm font-normal text-muted-foreground">lá</span>
        </Stat>
        <Stat icon={<Clock aria-hidden className="size-4 text-primary" />} label="Thời gian học">
          {studyTime.hours > 0 && (
            <>
              {studyTime.hours}
              <Unit>giờ</Unit>{" "}
            </>
          )}
          {studyTime.minutes}
          <Unit>phút</Unit>
        </Stat>
      </dl>
    </div>
  );
}

function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-1.5 text-sm font-normal text-muted-foreground">{children}</span>;
}

function Stat({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {icon}
        {label}
      </dt>
      <dd className="text-3xl font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
