import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { gradeDictation } from "@flumii/core/dictation-text";
import { explanationSections } from "@flumii/core/grammar-text";
import { ExplanationBlocks } from "@/app/(khung)/ngu-phap/[bai]/explanation-blocks";
import { LEVEL_NAMES } from "@/app/(khung)/ngu-phap/labels";
import { Ipa } from "@/app/ipa";
import { MistakeFeedback, MistakeMark } from "@/app/luyen-nghe/[bo]/[bai]/mistake-feedback";
import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { WordAudioButton } from "@/components/word-audio-button";
import { ExampleBox } from "@/components/word-example";
import { cn } from "@/lib/utils";
import { Scene } from "./scene";
import { Sloth } from "./sloth";
import { TryCard } from "./try-card";
import { DECK_WORDS } from "./words";

// The same page shows at / to a Visitor, and that is its address.
export const metadata: Metadata = { alternates: { canonical: "/" } };

const wrap = "mx-auto w-full max-w-7xl px-4 sm:px-6 md:px-10";
const h2 = "text-4xl leading-[1.1] font-medium tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl";

/** Waits of a Card always rated Đã nhớ, worked out by the app's own scheduler. */
const WAITS = [
  { wait: "2 ngày", size: "text-3xl lg:text-2xl xl:text-3xl" },
  { wait: "1 tháng", size: "text-5xl lg:text-4xl xl:text-5xl" },
  { wait: "4 tháng", size: "text-7xl lg:text-6xl xl:text-7xl" },
];
const LAST_WAIT = "1 năm";

/** Two mistakes of the lesson "used to", from content/grammar/b1/06-used-to.json. */
const MISTAKES = explanationSections(
  [
    "✗ I use to play the piano as a child. → I **used to** play the piano as a child.",
    "Câu khẳng định viết used to, có -d.",
    "✗ I'm used to get up early. → I'm used to **getting** up early.",
    "Be used to đi với V-ing.",
  ].join("\n"),
)[0].blocks;

/** A Dictation Line typed wrong, graded as Luyện nghe grades it. */
const LINE = { english: "Can I borrow your pen?", acceptedSpellings: [] };
const TYPED = "Can I borrowed your pen?";
const GRADE = gradeDictation(LINE, TYPED);

const LEVELS = [
  { level: "A1", body: "Mới bắt đầu, hoặc đã quên gần hết." },
  { level: "A2", body: "Nói được vài câu về mình và việc hằng ngày." },
  { level: "B1", body: "Tự xoay xở khi du lịch, kể lại được một chuyện." },
  { level: "B2", body: "Trao đổi được trong công việc." },
  { level: "C1", body: "Đọc tài liệu khó, viết được bài dài." },
] as const;

const GOALS = [
  { name: "Đời sống", body: "Nhà cửa, ăn uống, du lịch, sức khoẻ." },
  { name: "Công việc", body: "Email, họp hành, làm việc với khách hàng." },
  { name: "Thi IELTS, TOEIC", body: "Bộ từ chia theo band và mức điểm." },
  { name: "Học thuật", body: "Từ hay gặp trong bài giảng và bài nghiên cứu." },
];

/**
 * What Flumii is, for a Visitor. Its bars line up with those of VisitorFrame,
 * but signing in is the one action here, so the header carries nothing else;
 * the grammar path is linked where the page speaks of grammar.
 */
export default function Introduction() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-lg supports-backdrop-filter:bg-background/70">
        <div className={cn(wrap, "flex h-14 items-center gap-4 sm:gap-8 md:h-15")}>
          <Brand />
          <Link href="/dang-nhap" className={cn(buttonVariants(), "ml-auto h-11 px-5")}>
            Đăng nhập
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col overflow-x-clip">
        {/* The words on the left, the card to try level with the headline, and
            the mascot between them, standing in its own scene. */}
        <section className="relative isolate">
          <Scene />
          <div className={cn(wrap, "grid pt-4 sm:pt-10 lg:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1.3fr)] lg:grid-rows-[auto_1fr] lg:items-end lg:gap-x-4")}>
            <h1 className="text-[min(13vw,6rem)] leading-[1.15] font-medium tracking-[-0.04em] whitespace-nowrap lg:col-span-2 lg:text-[min(7vw,6rem)] lg:leading-[1.1]">
              Tiếng Anh <br />
              chậm mà chắc
            </h1>
            <div className="flex flex-col items-start gap-4 pt-3 sm:gap-5 sm:pt-4 lg:self-start lg:pt-6">
              <p className="max-w-md text-lg text-pretty text-muted-foreground lg:text-xl">
                Mỗi ngày học một ít. Flumii nhắc bạn ôn lại đúng lúc sắp quên, để từ đã học ở lại lâu dài.
              </p>
              <Link href="/dang-nhap" className={cn(buttonVariants(), "h-12 w-full px-6 text-base sm:w-auto")}>
                Bắt đầu học miễn phí
              </Link>
            </div>
            <TryCard />
          </div>
        </section>

        {/* The same sky goes on behind these, from the hills of the first scene to
            the dusk of the last; the hills stay out, as there is much to read. */}
        <div className="scene-sky">
          <section>
            <div className={cn(wrap, "flex flex-col gap-10 py-14 sm:gap-14 sm:pt-20 sm:pb-28")}>
              <div className="relative flex flex-col gap-4">
                <h2 className={h2}>
                  Càng nhớ lâu, <br />
                  càng ít phải ôn
                </h2>
                <p className="max-w-xl text-lg text-pretty text-muted-foreground lg:max-w-md xl:max-w-xl">
                  Mỗi lần ôn, bạn tự chấm mình nhớ tới đâu. Nhớ tốt thì từ đó lâu mới quay lại, quên thì nó quay
                  lại sớm. Bạn chỉ cần mở Flumii và làm phần của hôm nay.
                </p>
              </div>
              <Schedule />
            </div>
          </section>

          <section className={cn(wrap, "flex flex-col gap-8 py-14 sm:gap-10 sm:py-20")}>
            <h2 className={cn(h2, "max-w-2xl")}>Học từ, hiểu câu, nghe được và viết ra</h2>
            <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
              <Skill
                title="Từ vựng"
                body="Bộ từ theo chủ đề, mỗi từ có nghĩa tiếng Việt, ví dụ, giọng Anh và giọng Mỹ. Gặp từ mới ở ngoài, bạn lưu vào danh sách của mình để ôn cùng."
                className="lg:row-span-2"
              >
                <ul className="flex flex-1 flex-col divide-y">
                  {DECK_WORDS.map((word) => (
                    <li key={word.term} className="flex flex-1 flex-col justify-center gap-4 py-6 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <span lang="en" className="font-term text-4xl font-bold sm:text-5xl">
                            {word.term}
                          </span>
                          <span className="text-lg text-muted-foreground">
                            <Ipa word={word} accent="uk" />
                          </span>
                        </div>
                        <WordAudioButton
                          word={word}
                          accent="uk"
                          className="size-11 rounded-full bg-muted hover:bg-muted-foreground/15"
                        />
                      </div>
                      <p className="text-xl font-semibold">{word.meaning}</p>
                      <ExampleBox word={word} />
                    </li>
                  ))}
                </ul>
              </Skill>

              <Skill
                title="Ngữ pháp"
                body="Lý thuyết ngắn gọn bằng tiếng Việt, kèm lỗi người Việt hay mắc và bài luyện tập."
                action={
                  <Link href="/ngu-phap" className={cn(buttonVariants({ variant: "outline" }), "h-11 self-start px-5 text-base")}>
                    Đọc thử ngữ pháp
                  </Link>
                }
              >
                <ExplanationBlocks blocks={MISTAKES} flat />
              </Skill>

              <Skill title="Luyện nghe" body="Nghe từng câu rồi gõ lại. Sai chữ nào, Flumii chỉ ra chữ đó.">
                <Sloth
                  peek
                  headphones
                  mood="glad"
                  viewBox="44 36 152 98"
                  className="absolute right-5 bottom-full w-28 sm:right-8 sm:w-36"
                />
                <div className="flex flex-col gap-4">
                  <p lang="en" className="border-b-2 border-destructive pb-2 text-2xl font-medium sm:text-3xl">
                    {!GRADE.right && (
                      <>
                        {TYPED.slice(0, GRADE.mistake.from)}
                        <MistakeMark mistake={GRADE.mistake} typed={TYPED} />
                        {TYPED.slice(GRADE.mistake.to)}
                      </>
                    )}
                  </p>
                  {!GRADE.right && (
                    <MistakeFeedback mistake={GRADE.mistake} typed={TYPED} english={LINE.english} revealed={false} />
                  )}
                </div>
              </Skill>

              <Skill
                title="Luyện viết"
                body="Dịch từng câu sang tiếng Anh với các từ gợi ý, hoặc viết cả bài theo đề. Bài đang viết được tự lưu."
                className="lg:col-span-2"
              >
                <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
                  <div className="flex flex-col gap-3">
                    <p className="text-xl font-medium text-pretty">Hạn chót cho dự án là thứ Sáu tới.</p>
                    <ul aria-label="Từ nên dùng" className="flex flex-wrap gap-1.5">
                      {["deadline", "project"].map((word) => (
                        <li key={word}>
                          <Badge variant="secondary" lang="en">
                            <Check aria-hidden />
                            {word}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-end justify-between gap-3 lg:-mt-24">
                      <p className="text-base font-semibold">Câu tiếng Anh của bạn</p>
                      <Sloth holding="pencil" viewBox="44 36 152 194" className="-mt-4 -mb-2 w-24 shrink-0 sm:w-32" />
                    </div>
                    <p lang="en" className="min-h-20 rounded-lg border bg-background px-3 py-2.5 text-lg">
                      The deadline for the project is next Friday.
                    </p>
                  </div>
                </div>
              </Skill>
            </div>
          </section>

          <section>
            <div className={cn(wrap, "flex flex-col gap-8 py-14 sm:gap-10 sm:py-20")}>
              <h2 className={h2}>Chọn theo trình độ và mục tiêu của bạn</h2>
              <div className="flex flex-col gap-6">
                <div className="flex items-end justify-between gap-4">
                  <h3 className="text-2xl font-semibold tracking-tight">Trình độ</h3>
                  {/* On wide screens it waits at the top of the hill instead. */}
                  <Sloth wave backpack flag mood="glad" viewBox="0 36 200 194" className="w-32 shrink-0 sm:w-36 lg:hidden" />
                </div>
                <p className="max-w-prose text-lg text-pretty lg:max-w-md">
                  Chưa biết mình ở mức nào? Sau khi đăng nhập, bài kiểm tra đầu vào ở phần Ngữ pháp sẽ chỉ chỗ bạn nên bắt đầu.
                </p>
                <Climb />
              </div>
              <div className="flex flex-col gap-6">
                <h3 className="text-2xl font-semibold tracking-tight">Mục tiêu</h3>
                <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
                  {GOALS.map(({ name, body }) => (
                    <div key={name} className="flex flex-col gap-1">
                      <dt className="text-lg font-semibold">{name}</dt>
                      <dd className="text-pretty text-muted-foreground">{body}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </section>
        </div>

        {/* The page opened by day and closes at dusk, in the same place. */}
        <section className="relative isolate">
          <Scene dusk />
          <div className={cn(wrap, "flex flex-col items-start gap-6 pt-20 pb-10 sm:items-center sm:gap-8 sm:pt-28 sm:pb-14 sm:text-center")}>
            <h2 className={h2}>Hôm nay học vài từ thôi</h2>
            <p className="max-w-md text-lg text-pretty text-muted-foreground">
              Đăng nhập bằng Google hoặc email. Lần sau mở Flumii, phần cần ôn đã xếp sẵn cho bạn.
            </p>
            <Link href="/dang-nhap" className={cn(buttonVariants(), "h-12 w-full px-6 text-base sm:w-auto")}>
              Bắt đầu học miễn phí
            </Link>
            <Sloth wave mood="glad" bun viewBox="0 36 200 194" className="mt-6 w-56 self-center sm:mt-16 sm:w-72" />
          </div>
        </section>
      </main>

      <footer className="relative -mt-0.5 bg-background">
        <div className={cn(wrap, "py-6 text-sm text-muted-foreground")}>
          <Link href="/chinh-sach-quyen-rieng-tu" className="inline-flex min-h-11 items-center rounded-md outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
            Chính sách quyền riêng tư
          </Link>
        </div>
      </footer>
    </>
  );
}

/** The levels as stops on the way up a hill; on small screens, down a line. */
function Climb() {
  return (
    <ol className="relative isolate grid [--hill:#d8e8dd] [--trail:#3a7f80] max-lg:before:absolute max-lg:before:top-8 max-lg:before:bottom-20 max-lg:before:left-2 max-lg:before:border-l-3 max-lg:before:border-dotted max-lg:before:border-(--trail) lg:-mt-14 lg:min-h-100 lg:grid-cols-5 lg:gap-6 dark:[--hill:#1b3b43] dark:[--trail:#5aa5a3]">
      <li aria-hidden className="absolute inset-x-0 top-0 -z-10 h-100 max-lg:hidden">
        {/* Wider than the list, to run off both sides of the page; flat at each stop. */}
        <svg viewBox="0 0 1000 400" preserveAspectRatio="none" className="size-full overflow-visible">
          <linearGradient id="climb-hill" x1="0" x2="0" y1="0" y2="400" gradientUnits="userSpaceOnUse">
            <stop offset="0.45" stopColor="var(--hill)" />
            <stop offset="1" stopColor="var(--hill)" stopOpacity="0" />
          </linearGradient>
          <path
            fill="url(#climb-hill)"
            d="M-1000 236C-500 236 -160 200 20 200C90 200 154 160 224 160C294 160 358 120 428 120C498 120 562 80 632 80C702 80 766 40 836 40C1000 40 1300 84 2000 90V400H-1000Z"
          />
          <path
            fill="none"
            stroke="var(--trail)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="0.1 9"
            vectorEffect="non-scaling-stroke"
            d="M20 200C90 200 154 160 224 160C294 160 358 120 428 120C498 120 562 80 632 80C702 80 766 40 836 40"
          />
        </svg>
        <Sloth wave backpack flag mood="glad" viewBox="0 36 200 194" className="absolute -top-26 left-[83%] w-38 xl:left-[86%]" />
      </li>
      {LEVELS.map(({ level, body }, i) => (
        <li
          key={level}
          style={{ "--ridge": `${200 - i * 40}px` } as CSSProperties}
          className="relative flex gap-5 max-lg:py-4 max-lg:pl-10 lg:flex-col lg:gap-3 lg:pt-[calc(var(--ridge)+1.75rem)]"
        >
          <span
            aria-hidden
            className="absolute top-6 left-0 size-5 rounded-full border-4 border-(--trail) bg-card lg:top-[calc(var(--ridge)-0.625rem)] lg:left-3.5"
          />
          <span className="w-14 shrink-0 text-4xl leading-none font-medium tracking-[-0.04em] lg:text-5xl">{level}</span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-semibold">{LEVEL_NAMES[level]}</span>
            <span className="text-pretty text-muted-foreground">{body}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The waits of one Word, each set larger than the last: the size is the wait. */
function Schedule() {
  return (
    <figure className="relative flex flex-col gap-6">
      <Sloth
        mood="asleep"
        bun
        viewBox="12 36 206 196"
        className="absolute -top-2 right-0 w-28 sm:w-44 lg:top-auto lg:right-auto lg:bottom-27 lg:left-0 lg:w-36 xl:bottom-30 xl:w-40"
      />
      <ol className="flex flex-col gap-3 leading-none font-medium tracking-[-0.04em] whitespace-nowrap lg:flex-row lg:items-baseline lg:justify-between lg:gap-x-6">
        {WAITS.map(({ wait, size }) => (
          <li key={wait} className={size}>
            {wait}
          </li>
        ))}
        <li className="relative pt-[0.08em] text-[min(33vw,12rem)] lg:text-[min(14vw,12rem)]">
          {LAST_WAIT}
          {/* Placed in em, to stand on the "n" at every size, clear of the "1". */}
          <Sloth
            wave
            holding="card"
            say={["Tới giờ ôn", "rồi nè!"]}
            viewBox="-8 -36 226 268"
            className="absolute bottom-[0.665em] left-[-0.07em] w-[1.6em] max-w-none tracking-normal max-lg:hidden"
          />
        </li>
      </ol>
      <figcaption className="border-t pt-4 text-muted-foreground">
        Khoảng nghỉ giữa các lần ôn một từ, khi lần nào bạn cũng chấm “Đã nhớ”.
      </figcaption>
    </figure>
  );
}

function Skill({
  title,
  body,
  action,
  className,
  children,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("relative flex flex-col gap-8 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-8", className)}
    >
      <div className="flex flex-col gap-2">
        <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
        <p className="max-w-prose text-pretty text-muted-foreground">{body}</p>
      </div>
      {children}
      {action}
    </section>
  );
}
