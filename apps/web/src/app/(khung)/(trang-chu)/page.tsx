import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ChevronRight,
  Flame,
  Leaf,
  Library,
  Shuffle,
  TextQuote,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { Progress as LearnerProgress, Xp } from "@flumii/core";
import { xpLevelOf } from "@flumii/core/xp-level";
import { count } from "@/lib/count";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { PageSkeleton } from "@/components/loading";
import { TodayPanel } from "@/components/today-panel";

export const metadata: Metadata = { title: "Trang chủ · Flumii" };

/** A panel of the dashboard: white on the frost ground. */
const panel = "rounded-2xl bg-card ring-1 ring-foreground/10";

export default function TodayPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const { user, learner } = await requireLearner();
  const [progress, inProgress, xp] = await Promise.all([
    core.progress(learner.id),
    core.decksInProgress(learner.id),
    core.xp(learner.id),
  ]);

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">
        {/* Magic link sign-ups have no name. */}
        {user.name ? `Xin chào, ${user.name}` : "Xin chào"}
      </h1>

      {/*
        DOM order is the phone order (today, then the Streak and Cấp, then the
        rest); from lg those two move to a column on the right.
      */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-x-8 lg:gap-y-10">
        <div className="lg:col-start-1">
          {progress.learnedWordCount > 0 ? (
            <TodayPanel progress={progress} resume={inProgress[0]} />
          ) : (
            <FirstWords />
          )}
        </div>

        <aside
          aria-label="Thành tích"
          className="flex flex-col gap-4 lg:col-start-2 lg:row-span-3 lg:row-start-1"
        >
          <Streak progress={progress} xp={xp} />
          <XpLevel totalXp={xp.total} />
        </aside>

        <div className="lg:col-start-1">
          <Vocabulary />
        </div>

        <div className="lg:col-start-1">
          <TranslationPractice />
        </div>
      </div>
    </div>
  );
}

/** For a Learner with no Card yet: the way to their first new Words. */
function FirstWords() {
  return (
    <section
      aria-labelledby="bat-dau"
      className={`${panel} flex flex-col items-start gap-4 p-5 sm:p-7`}
    >
      <div className="flex flex-col gap-1.5">
        <h2 id="bat-dau" className="font-medium">
          Bắt đầu học từ mới
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          Chọn một bộ từ của Flumii rồi chọn những từ bạn muốn học. Từ đã học sẽ
          được nhắc ôn lại đúng lúc sắp quên.
        </p>
      </div>
      <Link href="/tu-vung" className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
        Xem bộ từ của Flumii
      </Link>
    </section>
  );
}

/**
 * The Streak, whether today counts yet, the lá earned today and this week,
 * and the Words learned so far.
 */
function Streak({ progress, xp }: { progress: LearnerProgress; xp: Xp }) {
  const { streak, studiedToday, learnedWordCount } = progress;
  return (
    <section aria-labelledby="chuoi-ngay" className={`${panel} flex flex-col gap-4 p-5`}>
      <div className="flex items-center gap-3">
        <span
          className={
            studiedToday
              ? "grid size-10 place-items-center rounded-full bg-primary/10 text-primary"
              : "grid size-10 place-items-center rounded-full bg-muted text-muted-foreground"
          }
        >
          <Flame aria-hidden className="size-5" />
        </span>
        <div className="flex flex-col">
          <h2 id="chuoi-ngay" className="font-semibold tabular-nums">
            Chuỗi {streak} ngày
          </h2>
          <p className="text-sm text-muted-foreground">
            {studiedToday ? "Hôm nay bạn đã học" : "Hôm nay bạn chưa học"}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 border-t pt-4">
        <XpStat label="Hôm nay" xp={xp.today} />
        <XpStat label="Tuần này" xp={xp.week} />
      </dl>
      <p className="border-t pt-4 text-sm text-muted-foreground">
        <span className="font-medium text-foreground tabular-nums">{learnedWordCount}</span>{" "}
        từ đã học
      </p>
    </section>
  );
}

/** The lá earned over a span, shown even when it is 0. */
function XpStat({ label, xp }: { label: string; xp: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-1.5 font-semibold tabular-nums">
        <Leaf aria-hidden className="size-4 text-primary" />
        {count(xp)} lá
      </dd>
    </div>
  );
}

/** The Learner's XP Level (Cấp), and how far they are toward the next. */
function XpLevel({ totalXp }: { totalXp: number }) {
  const { xpLevel, earned, needed, missing } = xpLevelOf(totalXp);
  return (
    <section aria-labelledby="cap" className={`${panel} flex flex-col gap-3 p-5`}>
      <h2 id="cap" className="font-semibold tabular-nums">
        Cấp {xpLevel}
      </h2>
      <Progress
        value={earned}
        max={needed}
        aria-label={`Tiến độ lên Cấp ${xpLevel + 1}`}
        aria-valuetext={`${count(earned)}/${count(needed)} lá`}
      />
      <p className="text-sm text-muted-foreground tabular-nums">
        Còn {count(missing)} lá nữa lên Cấp {xpLevel + 1}
      </p>
    </section>
  );
}

/** The way into the Từ vựng area: its Courses and their Decks. */
function Vocabulary() {
  return (
    <section aria-labelledby="tu-vung" className="flex flex-col gap-3">
      <h2 id="tu-vung" className="font-medium">
        Từ vựng
      </h2>
      <Link
        href="/tu-vung"
        className={`${panel} flex items-center gap-4 px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50`}
      >
        <Library aria-hidden className="size-5 shrink-0 text-primary" />
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="font-medium">Khoá học và bộ từ</span>
          <span className="text-sm text-muted-foreground">
            Bộ từ theo mục tiêu như TOEIC hay IELTS, lọc theo trình độ của bạn.
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </section>
  );
}

/** The ways into translation practice, none open yet. */
function TranslationPractice() {
  return (
    <section aria-labelledby="luyen-dich" className="flex flex-col gap-3">
      <h2 id="luyen-dich" className="font-medium">
        Luyện dịch
      </h2>
      <ul className={`${panel} flex flex-col divide-y`}>
        <ComingSoon
          icon={TextQuote}
          title="Theo bài"
          description="Dịch từng câu của một bài đọc về công việc, Anh → Việt hoặc Việt → Anh."
        />
        <ComingSoon
          icon={Shuffle}
          title="Câu ngẫu nhiên"
          description="Từng câu lấy từ mọi bài đọc ở trình độ bạn chọn."
        />
      </ul>
    </section>
  );
}

/** A way in that is not open yet: dimmed, not a link. */
function ComingSoon({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <li className="flex items-center gap-4 px-5 py-4 text-muted-foreground">
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="font-medium">{title}</span>
        <span className="text-sm">{description}</span>
      </span>
      <Badge variant="outline">Sắp có</Badge>
    </li>
  );
}
