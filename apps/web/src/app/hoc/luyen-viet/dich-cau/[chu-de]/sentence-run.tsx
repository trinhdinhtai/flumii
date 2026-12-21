"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, PenLine, Shuffle, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { countWords, MAX_WRITING_LENGTH, type WritingLevel, type WritingSentence, type WritingTopicKey } from "@flumii/core";
import { cn } from "@/lib/utils";
import { RANDOM_SENTENCES, sentencePath, WRITING_PATH, WRITING_TOPIC_NAMES } from "../../labels";
import { WRITING_TOPIC_ICONS } from "../../topic-icons";
import { SAVE_LABELS, useDraft, uses } from "../../use-draft";

/**
 * The Dịch câu sentences of a topic, written one after another on one
 * screen: the Vietnamese sentence, the Learner's English, kept as they
 * type, and a row of steps to see which are written and jump to one. Xong
 * ends on what the Learner wrote, rather than dropping them on the list.
 */
export function SentenceRun({
  topic,
  title,
  level,
  sentences,
  start,
}: {
  /** The topic whose sentences these are; null for random ones of every topic. */
  topic: WritingTopicKey | null;
  title: string;
  level: WritingLevel | undefined;
  sentences: WritingSentence[];
  start: number;
}) {
  const [index, setIndex] = useState(start);
  const [finished, setFinished] = useState(false);
  /** What the Learner has written for each sentence, by id, as they type. */
  const [texts, setTexts] = useState(() => new Map(sentences.map((s) => [s.id, s.draft])));
  const sentence = sentences[index];
  const last = index === sentences.length - 1;
  const written = sentences.filter((s) => texts.get(s.id)?.trim()).length;
  const listHref = level ? `${WRITING_PATH}?trinh-do=${level}` : WRITING_PATH;
  const TopicIcon = topic ? WRITING_TOPIC_ICONS[topic] : Shuffle;

  if (finished) {
    const firstLeft = sentences.findIndex((s) => !texts.get(s.id)?.trim());
    return (
      <RunSummary
        title={title}
        sentences={sentences}
        texts={texts}
        listHref={listHref}
        // A random run's next is ten more; a topic's is the list, to pick another.
        moreHref={topic === null ? sentencePath(RANDOM_SENTENCES, undefined, level) : undefined}
        onWriteLeft={
          firstLeft === -1
            ? undefined
            : () => {
                setIndex(firstLeft);
                setFinished(false);
              }
        }
      />
    );
  }

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <Link
          href={listHref}
          aria-label="Thoát luyện dịch câu"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2" })}
        >
          <X />
        </Link>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <TopicIcon aria-hidden className="size-4" />
          <span className="font-medium text-foreground">{title}</span>
          <span className="tabular-nums">
            Đã viết {written}/{sentences.length} câu
          </span>
        </p>
      </header>

      <nav aria-label="Các câu" className="flex gap-1">
        {sentences.map((s, i) => {
          const done = Boolean(texts.get(s.id)?.trim());
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Câu ${i + 1}${done ? ", đã viết" : ""}`}
              aria-current={i === index ? "step" : undefined}
              className={cn(
                // A 6px bar, but a 26px target above and below it (WCAG 2.5.8).
                "relative h-1.5 flex-1 rounded-full outline-none after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-[''] transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring/50",
                done ? "bg-foreground" : "bg-muted",
                i === index && "ring-2 ring-primary ring-offset-2 ring-offset-background",
              )}
            />
          );
        })}
      </nav>

      <SentenceEditor
        // A fresh editor for each sentence; leaving one saves it.
        key={sentence.id}
        sentence={sentence}
        position={index + 1}
        count={sentences.length}
        // A random run mixes topics, so each sentence tells its own.
        showTopic={topic === null}
        draft={texts.get(sentence.id) ?? ""}
        onChange={(text) => setTexts((old) => new Map(old).set(sentence.id, text))}
        onNext={() => (last ? setFinished(true) : setIndex(index + 1))}
      />

      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ArrowLeft aria-hidden />
          Câu trước
        </Button>
        {last ? (
          // Leaving the editor saves the last sentence, as moving to another does.
          <Button onClick={() => setFinished(true)}>
            <Check aria-hidden />
            Xong
          </Button>
        ) : (
          <Button onClick={() => setIndex(index + 1)}>
            Câu tiếp
            <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
    </>
  );
}

/**
 * The end of a run: how many sentences the Learner wrote, and each
 * Vietnamese sentence over their English, to read back what they made.
 */
function RunSummary({
  title,
  sentences,
  texts,
  listHref,
  moreHref,
  onWriteLeft,
}: {
  title: string;
  sentences: WritingSentence[];
  texts: Map<string, string>;
  listHref: string;
  /** Another run of the same kind, when there is one to start. */
  moreHref: string | undefined;
  /** Back to the first sentence left unwritten, when one is. */
  onWriteLeft: (() => void) | undefined;
}) {
  const written = sentences.filter((s) => texts.get(s.id)?.trim()).length;
  const left = sentences.length - written;

  return (
    <section aria-labelledby="tong-ket" className="flex flex-col gap-6">
      <header className="flex flex-col items-center gap-3 pt-6 text-center">
        <span
          aria-hidden
          className="grid size-14 place-items-center rounded-2xl bg-muted text-foreground motion-safe:animate-celebrate"
        >
          <Check className="size-7" />
        </span>
        <h1 id="tong-ket" className="text-2xl font-semibold tracking-tight text-balance">
          {left === 0 ? "Bạn đã viết hết các câu" : `Còn ${left} câu chưa viết`}
        </h1>
        <p className="text-muted-foreground tabular-nums">
          {title}: đã viết {written}/{sentences.length} câu
        </p>
      </header>

      <ol aria-label="Các câu bạn đã viết" className="flex flex-col divide-y divide-foreground/10 rounded-2xl bg-card ring-1 ring-foreground/10">
        {sentences.map((s, i) => {
          const english = texts.get(s.id)?.trim();
          return (
            <li key={s.id} className="flex gap-3 px-4 py-3.5">
              <span className="w-5 shrink-0 pt-0.5 text-sm text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="flex min-w-0 flex-col gap-1">
                <span lang="vi" className="text-sm text-muted-foreground text-pretty">
                  {s.vietnamese}
                </span>
                {english ? (
                  <span lang="en" className="font-medium text-pretty">
                    {english}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground italic">Chưa viết</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={listHref} className={buttonVariants({ variant: "outline" })}>
          Về danh sách
        </Link>
        {onWriteLeft ? (
          <Button onClick={onWriteLeft}>
            <PenLine aria-hidden />
            Viết nốt {left} câu
          </Button>
        ) : moreHref ? (
          // A fresh page: the server draws ten new sentences.
          <a href={moreHref} className={buttonVariants()}>
            <Shuffle aria-hidden />
            Thêm câu ngẫu nhiên
          </a>
        ) : null}
      </div>
    </section>
  );
}

function SentenceEditor({
  sentence,
  position,
  count,
  showTopic,
  draft,
  onChange,
  onNext,
}: {
  sentence: WritingSentence;
  position: number;
  count: number;
  showTopic: boolean;
  draft: string;
  onChange: (text: string) => void;
  onNext: () => void;
}) {
  const { text, setText, state, error } = useDraft(sentence.id, draft);
  const inputId = `cau-${sentence.id}`;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <p className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
          <Badge variant="secondary">
            <span className="sr-only">Trình độ </span>
            {sentence.level}
          </Badge>
          Câu {position}/{count}
          {showTopic && <span>{WRITING_TOPIC_NAMES[sentence.topic]}</span>}
        </p>
        <h1 lang="vi" className="text-xl font-medium text-pretty">
          {sentence.vietnamese}
        </h1>
        {sentence.usefulWords.length > 0 && (
          <ul aria-label="Từ nên dùng" className="flex flex-wrap gap-1.5">
            {sentence.usefulWords.map((word, i) => {
              const used = uses(text, word);
              return (
                <li key={i}>
                  <Badge variant={used ? "secondary" : "outline"} lang="en">
                    {used && <Check aria-hidden />}
                    {word}
                    {used && <span className="sr-only"> (đã dùng)</span>}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={inputId} className="text-base font-semibold">
            Câu tiếng Anh của bạn
          </Label>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {SAVE_LABELS[state]}
          </p>
        </div>
        <Textarea
          id={inputId}
          lang="en"
          autoFocus
          value={text}
          maxLength={MAX_WRITING_LENGTH}
          onChange={(event) => {
            setText(event.target.value);
            onChange(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              onNext();
            }
          }}
          placeholder="Dịch câu trên sang tiếng Anh…"
          autoCapitalize="sentences"
          spellCheck={false}
          className="min-h-28 text-base leading-relaxed"
        />
        <p className="flex items-center justify-between gap-3 text-sm text-muted-foreground tabular-nums">
          <span>
            {countWords(text)} từ / gợi ý {sentence.minWords}–{sentence.maxWords} từ
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Kbd>Ctrl</Kbd>
            <Kbd>Enter</Kbd>
            câu tiếp
          </span>
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
