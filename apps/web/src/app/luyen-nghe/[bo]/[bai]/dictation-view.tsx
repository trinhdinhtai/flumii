"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Eye,
  Lightbulb,
  Play,
  Repeat,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  TriangleAlert,
  Volume2,
} from "lucide-react";
import { playFeedback } from "@/components/feedback-sound";
import { playAudio, preloadAudio } from "@/components/word-audio-button";
import { isComposing, KeyHint, SessionHeader, type ShortcutGroup } from "@/components/lesson";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import type {
  Accent,
  DictationAnswer,
  DictationLineState,
  DictationLineToStudy,
  OpenedDictationLesson,
} from "@flumii/core";
import { dictationWords, gradeDictation, type DictationMistake } from "@flumii/core/dictation-text";
import { NARRATOR } from "@flumii/core/dictation-writer";
import { cn } from "@/lib/utils";
import { MistakeFeedback, MistakeMark } from "./mistake-feedback";
import { setDictationSetting, useDictationSetting } from "./dictation-settings";
import { LineNote } from "./line-note";
import { ListeningSettings } from "./listening-settings";
import { SongClip, type LineSound } from "./song-clip";
import { SongVideo } from "./song-video";
import { useDictationKeys } from "./use-dictation-keys";
import { typedLineCount } from "./use-dictation-run";
import { useLinePlayer } from "./use-line-player";
import { WholeLesson } from "./whole-lesson";

/** Từng câu, to do the lines one at a time, or Cả bài, to hear them all. */
type Tab = "tung-cau" | "ca-bai";

/** The keys, as in lessons on Words where they have the same; `?` is left to be typed. */
const SHORTCUTS: ShortcutGroup[] = [
  {
    keys: [
      { key: "Enter", does: "Kiểm tra, rồi sang câu tiếp" },
      { key: "Ctrl", does: "Nghe lại (nhấn rồi thả)" },
      { key: "Ctrl + [", does: "Câu trước" },
      { key: "Ctrl + ]", does: "Câu sau" },
      { key: "Esc", does: "Thoát bài" },
    ],
  },
];

/** Why the Learner's line did not pass, until they change it. */
type Problem =
  | { kind: "blank" }
  | {
      kind: "mistake";
      mistake: DictationMistake;
      /** What the mistake was found in. */
      typed: string;
      /** Whether the right words at the mistake show. */
      revealed: boolean;
    };

/** Leaves the focus, and so a phone's keyboard, in the box when a button beside it is pressed. */
function keepFocus(event: MouseEvent) {
  event.preventDefault();
}

/**
 * Lines of a Dictation Lesson, from the first one not done: the Learner
 * hears a line, types it whole and presses Enter to check it. Right shows
 * the line as written with its translation, and Enter goes on. Wrong keeps
 * what they typed, marks the first mistake and puts the cursor there,
 * without the right words unless they ask for them; skipping the line shows
 * it all. What they type in each line stays while they move between lines,
 * but not after they leave, and while they listen in Cả bài.
 */
export function DictationView({
  lesson,
  lines,
  modeName,
  exitNote,
  outcomes,
  notice,
  finishLabel,
  notes,
  onSaveNote,
  onAnswer,
  onFinish,
}: {
  lesson: OpenedDictationLesson;
  /** The lines of the lesson to do. */
  lines: DictationLineToStudy[];
  modeName: string;
  /** What becomes of what the Learner did if they leave. */
  exitNote: string;
  /** How each of the lines went; null for one not done, and "repeated" for a repeated line of a song, shown in full. */
  outcomes: DictationLineState[];
  /** Something to tell the Learner, above the line. */
  notice?: ReactNode;
  /** The button that calls `onFinish`. */
  finishLabel: string;
  /** The Learner's Line Notes, by line position in the lesson. */
  notes: Record<number, string>;
  /** Saves the note on the line at a position in the lesson; the error, or null once saved. */
  onSaveNote: (position: number, text: string) => Promise<string | null>;
  /** Called with the index in `lines` of one typed right, or whose answer was just seen. */
  onAnswer: (index: number, answer: DictationAnswer) => void;
  /** Called when the Learner goes on with no line left to do. */
  onFinish: () => void;
}) {
  const [tab, setTab] = useState<Tab>("tung-cau");
  const [position, setPosition] = useState(() => Math.max(0, outcomes.indexOf(null)));
  /** What the Learner typed, by line. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  /**
   * The lines that show in full: typed right, skipped, or done before. One
   * with only its answer seen has an outcome, but is still there to type.
   */
  const [done, setDone] = useState<ReadonlySet<number>>(
    () => new Set(outcomes.flatMap((outcome, i) => (outcome ? [i] : []))),
  );
  const [problem, setProblem] = useState<Problem | null>(null);
  /** Whether the whole line shows, for the Learner to type from. */
  const [wholeShown, setWholeShown] = useState(false);
  const revealNow = useDictationSetting("reveal-now");
  // A song is heard from its video, one clip for each line, in Từng câu and Cả bài alike.
  const [song] = useState(() => (lesson.song ? new SongClip() : null));
  const line = lines[position];
  const { player, audio, started, failed, blocked, listen, playNewLine, leaveLine, backToLine, chooseAutoRepeats } =
    useLinePlayer(song, line.clip);
  const input = useRef<HTMLTextAreaElement>(null);
  /** Where the cursor goes in the box once it shows what it should. */
  const caret = useRef<number | null>(null);

  const next = lines.at(position + 1);
  const text = typed[position] ?? "";
  const right = done.has(position);
  const sawAnswer = outcomes[position] === "answer-seen";
  /** A repeated line of a song: sung before, it shows in full with nothing to type. */
  const repeated = outcomes[position] === "repeated";
  /**
   * Right, what was typed shows under the line only where its words differ,
   * as with an accepted spelling; the same words again would only repeat it.
   */
  const typedOtherWords =
    right && !!text.trim() && dictationWords(text).join(" ") !== dictationWords(line.english).join(" ");
  // A line of a song has no speaker.
  const speaker = line.speaker && (
    <p lang={line.speaker === NARRATOR ? undefined : "en"} className="text-sm font-medium text-muted-foreground">
      {line.speaker}
    </p>
  );
  const firstLeft = outcomes.indexOf(null);

  function pressPlay() {
    listen();
    input.current?.focus();
  }

  /** Shows a tab, with the other one's audio stopped: only one ever plays. */
  function showTab(to: Tab) {
    leaveLine();
    setTab(to);
  }

  function goTo(to: number) {
    if (to === position || !(to in lines)) return;
    // Done before, or on another device since, it shows in full.
    if (outcomes[to] && !typed[to]) setDone((before) => new Set(before).add(to));
    leaveLine();
    setPosition(to);
    setProblem(null);
    setWholeShown(false);
  }

  useDictationKeys({
    enabled: tab === "tung-cau",
    onEnter: checkOrGoOn,
    onListen: pressPlay,
    onPrevious: () => goTo(position - 1),
    onNext: () => goTo(position + 1),
  });

  // The cursor, once the box holds the text it was placed in.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  function setText(value: string) {
    setTyped({ ...typed, [position]: value });
    setProblem(null);
  }

  /** Goes on from a finished line: to the next one, back to one jumped over, or out. */
  function goOn() {
    if (firstLeft < 0) onFinish();
    else goTo(next ? position + 1 : firstLeft);
  }

  /** Counts the line as one the Learner saw the answer of. */
  function markAnswerSeen() {
    onAnswer(position, { outcome: "answer-seen" });
  }

  function reveal() {
    if (problem?.kind !== "mistake" || problem.revealed) return;
    markAnswerSeen();
    setProblem({ ...problem, revealed: true });
    input.current?.focus();
  }

  function showWhole() {
    markAnswerSeen();
    setWholeShown(true);
    input.current?.focus();
  }

  function skip() {
    markAnswerSeen();
    setProblem(null);
    setDone((before) => new Set(before).add(position));
    input.current?.focus();
  }

  // A new line, once the player has its audio.
  const showNewLine = useEffectEvent(() => {
    playNewLine();
    input.current?.focus();
  });
  const shown = useRef(position);
  useEffect(() => {
    if (shown.current === position) return;
    shown.current = position;
    showNewLine();
  }, [position]);

  // While the line is typed, its Words load, to be heard at once when they show.
  useEffect(() => {
    preloadAudio(
      Object.values(line.pronunciations).flatMap((word) => word[lesson.accent].audio ?? []),
    );
  }, [line.pronunciations, lesson.accent]);

  // Back on Từng câu, the box takes the keys again, Enter included.
  const showLineAgain = useEffectEvent(() => {
    backToLine();
    input.current?.focus();
  });
  const shownTab = useRef(tab);
  useEffect(() => {
    if (shownTab.current === tab) return;
    shownTab.current = tab;
    if (tab === "tung-cau") showLineAgain();
  }, [tab]);

  function check() {
    // Back from the Kiểm tra button, to fix the line or go on with Enter.
    input.current?.focus();
    const grade = gradeDictation(line, text);
    if (grade.right) {
      setProblem(null);
      setDone((before) => new Set(before).add(position));
      onAnswer(position, { outcome: "typed-right", typed: text });
      playFeedback("right");
    } else if (!text.trim()) setProblem({ kind: "blank" });
    else {
      if (revealNow) markAnswerSeen();
      setProblem({ kind: "mistake", mistake: grade.mistake, typed: text, revealed: revealNow });
      caret.current = grade.mistake.cursor;
      playFeedback("wrong");
    }
  }

  /** What Enter does. */
  function checkOrGoOn() {
    if (right) goOn();
    else check();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter") return;
    if (isComposing(event.nativeEvent)) return;
    event.preventDefault();
    if (event.repeat) return;
    checkOrGoOn();
  }

  return (
    <>
      <h1 className="sr-only">Luyện nghe: {lesson.title}</h1>
      <SessionHeader
        backHref={`/luyen-nghe/${lesson.collection.slug}`}
        exitLabel="Thoát bài nghe"
        deckName={lesson.title}
        modeName={modeName}
        lessonUnderWay
        exitNote={exitNote}
        shortcuts={SHORTCUTS}
        aside={<LineCount count={lines.length} position={position} />}
      >
        <LinesDone
          outcomes={outcomes}
          position={position}
          onPick={(to) => {
            showTab("tung-cau");
            goTo(to);
          }}
        />
      </SessionHeader>
      {notice}

      {lesson.song && song ? (
        <SongVideo song={song} videoId={lesson.song.youtubeVideoId} title={lesson.title} blocked={blocked} />
      ) : (
        <>
          {/* One player for every line: a phone lets it play by itself once a tap has played it. */}
          <audio ref={audio} src={line.audio ?? undefined} preload="auto" />
          {next?.audio && <audio key={next.audio} src={next.audio} preload="auto" />}
        </>
      )}

      <Tabs value={tab} onValueChange={(to: Tab) => showTab(to)} className="flex-1 gap-4">
        <TabsList aria-label="Cách làm bài" className="w-full group-data-horizontal/tabs:h-11">
          <TabsTrigger value="tung-cau">Từng câu</TabsTrigger>
          <TabsTrigger value="ca-bai">Cả bài</TabsTrigger>
        </TabsList>

        <TabsContent value="ca-bai" className="text-base">
          <WholeLesson lines={lines} finished={done} song={song} />
        </TabsContent>

        <TabsContent value="tung-cau" className="flex flex-col gap-4 text-base">
          {/* What is heard in a slim bar on top; what the Learner writes, large, in the middle. */}
          <div data-typing-card className="flex flex-1 flex-col gap-4">
            <PlayerBar
              player={player}
              started={started}
              failed={failed}
              failedText={
                song
                  ? ["Không phát được video của câu này.", "Hãy thử lại sau ít phút."]
                  : ["Không tải được âm thanh của câu này.", "Hãy kiểm tra kết nối mạng."]
              }
              onListen={pressPlay}
              settings={
                <ListeningSettings
                  song={song !== null}
                  onAutoRepeats={chooseAutoRepeats}
                  onRevealNow={(on) => {
                    setDictationSetting("reveal-now", on);
                    if (on) reveal();
                  }}
                />
              }
            />

            <section
              aria-label={`Câu ${position + 1} trên ${lines.length}`}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center typing:justify-start typing:py-2",
                right && "motion-safe:animate-answer-pop",
                problem?.kind === "mistake" && "motion-safe:animate-answer-shake",
              )}
            >
              {!right && speaker}
              {/* Right, the box stays for Enter but out of sight: the line as written takes its place. */}
              <div className={cn("flex w-full flex-col items-center", right && "sr-only")}>
                <Label htmlFor="cau-vua-nghe" className="sr-only">
                  {repeated ? "Dòng lặp, không cần gõ" : right ? "Bạn đã gõ" : "Gõ lại câu vừa nghe"}
                </Label>
                <div className="grid w-full max-w-xl">
                  {/*
                   * The box grows with its text on a copy laid under it, out of
                   * sight: Safari on iOS does not size a textarea to its content.
                   */}
                  {!right && (
                    <p
                      aria-hidden
                      lang="en"
                      className={cn(
                        TYPED_TEXT,
                        "invisible col-start-1 row-start-1 border-0 border-b-2 border-transparent break-words whitespace-pre-wrap",
                      )}
                    >
                      {text || "Gõ lại câu bạn nghe được"}{" "}
                    </p>
                  )}
                  {/* The mistake marked in the box itself, on a copy of the text laid under it. */}
                  {!right && problem?.kind === "mistake" && problem.typed === text && (
                    <p
                      aria-hidden
                      lang="en"
                      className={cn(
                        TYPED_TEXT,
                        "pointer-events-none col-start-1 row-start-1 border-0 border-b-2 border-transparent break-words whitespace-pre-wrap text-transparent",
                      )}
                    >
                      {text.slice(0, problem.mistake.from)}
                      <MistakeMark mistake={problem.mistake} typed={text} />
                      {text.slice(problem.mistake.to)}
                    </p>
                  )}
                  <Textarea
                    ref={input}
                    id="cau-vua-nghe"
                    lang="en"
                    rows={1}
                    placeholder="Gõ lại câu bạn nghe được"
                    value={text}
                    // One line of speech: a pasted or composed line break is a space.
                    onChange={(event) => setText(event.target.value.replace(/\n/g, " "))}
                    onKeyDown={onKeyDown}
                    readOnly={right}
                    aria-invalid={problem?.kind === "mistake" || undefined}
                    aria-describedby="ket-qua"
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    // Written on the page, as in Viết lại: an underline rather than a box,
                    // dark enough to find the box by (3:1 against the page in both themes).
                    className={cn(
                      "col-start-1 row-start-1 h-full min-h-0 resize-none overflow-hidden rounded-none border-0 bg-transparent text-center focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent",
                      right
                        ? "px-0 py-0"
                        : cn(
                            TYPED_TEXT,
                            "border-b-2 border-muted-foreground/80 placeholder:font-normal focus-visible:border-primary aria-invalid:border-destructive",
                          ),
                    )}
                  />
                </div>
              </div>

              <div id="ket-qua" aria-live="polite" className="flex min-h-6 max-w-xl flex-col items-center gap-2">
                {problem?.kind === "blank" && (
                  <p className="text-muted-foreground">Bạn chưa gõ gì. Hãy nghe rồi gõ lại câu.</p>
                )}
                {problem?.kind === "mistake" && (
                  <MistakeFeedback
                    mistake={problem.mistake}
                    typed={problem.typed}
                    english={line.english}
                    revealed={problem.revealed}
                  />
                )}
                {!right && wholeShown && (
                  <p className="text-balance">
                    <span className="text-sm text-muted-foreground">Cả câu: </span>
                    <span lang="en" className="font-medium">
                      {line.english}
                    </span>
                  </p>
                )}
                {right && (
                  <>
                    {/* How it went first, then the line as written, said by its speaker, and what it means. */}
                    {repeated ? (
                      <p className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
                        <Repeat aria-hidden className="size-4 shrink-0" />
                        Dòng lặp, không cần gõ
                      </p>
                    ) : sawAnswer ? (
                      <p className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
                        <Eye aria-hidden className="size-4 shrink-0" />
                        Đã xem đáp án
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm font-medium text-foreground">
                        <CircleCheck aria-hidden className="size-4 shrink-0" />
                        Đúng rồi!
                      </p>
                    )}
                    <div className="mt-4 flex flex-col items-center gap-2">
                      {speaker}
                      <SaidLine
                        english={line.english}
                        pronunciations={line.pronunciations}
                        accent={lesson.accent}
                        oneAccent={song !== null}
                        answer={input}
                      />
                      <p className="text-lg text-muted-foreground text-balance">{line.vietnamese}</p>
                    </div>
                    {typedOtherWords && (
                      <p className="mt-4 text-sm text-muted-foreground">
                        Bạn gõ:{" "}
                        <span lang="en" className="text-foreground">
                          {text}
                        </span>
                      </p>
                    )}
                  </>
                )}
              </div>

              {!right && (
                <AnswerControls
                  canReveal={problem?.kind === "mistake" && !problem.revealed}
                  wholeShown={wholeShown}
                  onReveal={reveal}
                  onShowWhole={showWhole}
                  onSkip={skip}
                />
              )}

              {/* Only once the line is done: a note most often has words of the answer. */}
              {right && (
                <LineNote
                  key={line.position}
                  note={notes[line.position] ?? ""}
                  onSave={(text) => onSaveNote(line.position, text)}
                  answer={input}
                />
              )}
            </section>
          </div>

          {/* Within reach of a thumb, and in sight over a phone's keyboard. */}
          <div className="sticky bottom-0 -mx-4 -mb-6 flex gap-2 bg-background px-4 pt-2 pb-4 sm:-mx-6 sm:px-6">
            <LineStep label="Câu trước" shortcut="[">
              <Button
                variant="outline"
                className="size-12 bg-card hover:bg-muted dark:bg-card"
                aria-label="Câu trước"
                aria-keyshortcuts="Control+["
                disabled={position === 0}
                onMouseDown={keepFocus}
                onClick={() => goTo(position - 1)}
              />
            </LineStep>
            {!right ? (
              // Until the first listen, that is the one amber button.
              <Button
                variant={started ? "default" : "outline"}
                className={cn("h-12 flex-1 text-base", !started && "bg-card hover:bg-muted dark:bg-card")}
                onMouseDown={keepFocus}
                onClick={check}
              >
                Kiểm tra
                <KeyHint>Enter</KeyHint>
              </Button>
            ) : (
              <Button className="h-12 flex-1 text-base" onMouseDown={keepFocus} onClick={goOn}>
                {firstLeft < 0 ? finishLabel : next ? "Câu tiếp theo" : "Đến câu chưa làm"}
                <KeyHint>Enter</KeyHint>
              </Button>
            )}
            <LineStep label="Câu sau" shortcut="]">
              <Button
                variant="outline"
                className="size-12 bg-card hover:bg-muted dark:bg-card"
                aria-label="Câu sau"
                aria-keyshortcuts="Control+]"
                disabled={!next}
                onMouseDown={keepFocus}
                onClick={() => goTo(position + 1)}
              />
            </LineStep>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

/** Câu trước or Câu sau, `button` without its icon, with its shortcut Ctrl `shortcut` on hover. */
function LineStep({
  label,
  shortcut,
  children: button,
}: {
  label: "Câu trước" | "Câu sau";
  shortcut: string;
  children: ReactElement;
}) {
  const Icon = label === "Câu trước" ? ChevronLeft : ChevronRight;
  return (
    <Tooltip>
      <TooltipTrigger render={button}>
        <Icon />
      </TooltipTrigger>
      <TooltipContent>
        {label}
        <KbdGroup aria-hidden className="pointer-coarse:hidden">
          <Kbd>Ctrl</Kbd>
          <Kbd>{shortcut}</Kbd>
        </KbdGroup>
      </TooltipContent>
    </Tooltip>
  );
}

/** The label of each accent beside how a word is said in it. */
const ACCENT_NAMES = { uk: "UK", us: "US" } as const satisfies Record<Accent, string>;

/**
 * The line as written, large. A word whose pronunciation is known is
 * underlined with dots: clicking it says it in `accent` and opens how it
 * is said in both accents, in IPA, each to hear. Read out, it is the line
 * alone, then a button for each word.
 */
function SaidLine({
  english,
  pronunciations,
  accent,
  oneAccent,
  answer,
}: {
  english: string;
  pronunciations: DictationLineToStudy["pronunciations"];
  accent: Accent;
  /** Whether only `accent` shows, unnamed: a song is sung in one, not read out in either (ADR 0009). */
  oneAccent: boolean;
  /** Where focus goes back to, so Enter still goes on to the next line. */
  answer: RefObject<HTMLTextAreaElement | null>;
}) {
  const text = "text-2xl font-semibold tracking-tight sm:text-3xl";
  if (Object.keys(pronunciations).length === 0) {
    return (
      <p lang="en" className={cn(text, "text-balance")}>
        {english}
      </p>
    );
  }
  // A word keeps the punctuation beside it, as "snow." does.
  const words = english.split(/\s+/).filter(Boolean);
  return (
    <p lang="en" className="flex max-w-2xl flex-wrap justify-center gap-x-0.5 gap-y-2">
      <span className="sr-only">{english}</span>
      {words.map((word, i) => {
        const parts = dictationWords(word).flatMap((part) => pronunciations[part] ?? []);
        const ipa = (shown: Accent) => parts.map((part) => part[shown].ipa).join(" ");
        // A word written as two, as "well-known", has no one file to play.
        const audio = (shown: Accent) => (parts.length === 1 ? parts[0][shown].audio : null);
        const bare = word.replace(/[^\p{L}\p{N}'’-]/gu, "");
        if (parts.length === 0) {
          return (
            <span key={i} aria-hidden className={cn(text, "px-1.5")}>
              {word}
            </span>
          );
        }
        const play = (url: string | null) => url && playAudio(url);
        return (
          <Popover key={i}>
            <PopoverTrigger
              aria-label={`Cách đọc từ ${bare}`}
              className={cn(
                text,
                "cursor-pointer rounded-md px-1.5 underline decoration-muted-foreground/60 decoration-dotted decoration-2 underline-offset-6 transition-colors hover:bg-muted hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:bg-muted data-popup-open:text-primary",
              )}
              onMouseDown={keepFocus}
              onClick={() => play(audio(accent))}
            >
              {word}
            </PopoverTrigger>
            <PopoverContent initialFocus={false} finalFocus={answer} className="w-auto min-w-52 gap-1 p-2">
              <PopoverTitle className="px-1 text-base font-semibold" lang="en">
                {bare}
              </PopoverTitle>
              {(oneAccent ? [accent] : ([accent, accent === "uk" ? "us" : "uk"] as const)).map((each) => (
                <div key={each} className="flex items-center gap-3 rounded-md px-1 py-0.5">
                  {!oneAccent && (
                    <Badge variant="outline" className="w-9 justify-center">
                      {ACCENT_NAMES[each]}
                    </Badge>
                  )}
                  <span lang="en" className="flex-1 text-base">
                    /{ipa(each)}/
                  </span>
                  {audio(each) && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={oneAccent ? `Nghe từ ${bare}` : each === "uk" ? "Nghe giọng Anh-Anh" : "Nghe giọng Anh-Mỹ"}
                      onMouseDown={keepFocus}
                      onClick={() => play(audio(each))}
                    >
                      <Volume2 />
                    </Button>
                  )}
                </div>
              ))}
            </PopoverContent>
          </Popover>
        );
      })}
    </p>
  );
}

/** The size and weight of the line the Learner types, in the box and in the copy marking a mistake. */
const TYPED_TEXT = "px-0 pt-0 pb-2 text-2xl font-medium sm:text-3xl md:text-3xl";

/** Seconds as "0:03". */
function formatSeconds(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/**
 * The player of the line, as a slim bar: pressing it plays the line from its
 * start, and while it plays a bar fills as far as it has got, beside how long
 * the line takes at the speed chosen. Its settings sit at its end; a line whose audio would not load
 * offers to try again.
 */
function PlayerBar({
  player,
  started,
  failed,
  failedText,
  onListen,
  settings,
}: {
  player: RefObject<LineSound | null>;
  started: boolean;
  failed: boolean;
  /** What went wrong, then what to do. */
  failedText: [string, string];
  onListen: () => void;
  settings: ReactNode;
}) {
  const [playing, setPlaying] = useState(false);
  /** Where the line has got, and how long it is, in seconds at its speed; 0 until its audio is known. */
  const [time, setTime] = useState({ at: 0, length: 0 });

  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    const follow = () => {
      setPlaying(!audio.paused && !audio.ended);
      const rate = audio.playbackRate || 1;
      setTime({ at: audio.currentTime / rate, length: Number.isFinite(audio.duration) ? audio.duration / rate : 0 });
    };
    follow();
    const events = ["play", "timeupdate", "pause", "ended", "emptied", "loadedmetadata", "durationchange", "loadeddata", "canplay", "ratechange"];
    events.forEach((event) => audio.addEventListener(event, follow));
    return () => events.forEach((event) => audio.removeEventListener(event, follow));
  }, [player]);

  const heard = playing && time.length ? time.at / time.length : 0;
  const Icon = playing ? Volume2 : started ? RotateCcw : Play;
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-card p-2 ring-1 ring-foreground/10">
      {failed ? (
        <div role="alert" className="flex min-w-0 flex-1 items-center gap-3 px-1">
          <TriangleAlert aria-hidden className="size-5 shrink-0 text-destructive" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-medium">{failedText[0]}</span>{" "}
            <span className="text-muted-foreground">{failedText[1]}</span>
          </p>
          <Button variant="outline" size="sm" onClick={onListen}>
            <RotateCcw data-icon="inline-start" aria-hidden />
            Thử lại
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          className="group h-auto min-w-0 flex-1 justify-start gap-3 rounded-xl p-1 text-base hover:bg-transparent dark:hover:bg-transparent"
          onMouseDown={keepFocus}
          onClick={onListen}
        >
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200",
              started
                ? "bg-primary/10 text-primary group-hover:bg-primary/15"
                : "bg-primary text-primary-foreground group-hover:bg-primary/80",
            )}
          >
            <Icon aria-hidden className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center">
                {started ? "Nghe lại" : "Nghe câu này"}
                <KeyHint>Ctrl</KeyHint>
              </span>
              {time.length > 0 && (
                <span className="text-sm font-normal text-muted-foreground tabular-nums">
                  {playing ? `${formatSeconds(time.at)} / ${formatSeconds(time.length)}` : formatSeconds(time.length)}
                </span>
              )}
            </span>
            <span aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <span
                // The browser tells how far it has got about four times a second.
                className="block h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-linear"
                style={{ transform: `scaleX(${heard})` }}
              />
            </span>
          </span>
        </Button>
      )}
      <Popover>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                aria-label="Cài đặt nghe"
                className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "shrink-0 data-popup-open:bg-muted")}
              />
            }
          >
            <SlidersHorizontal aria-hidden />
          </TooltipTrigger>
          <TooltipContent>Cài đặt nghe</TooltipContent>
        </Tooltip>
        <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] gap-3 p-4">
          <PopoverTitle className="text-sm font-semibold">Cài đặt nghe</PopoverTitle>
          {settings}
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** What a mark says of its line to screen readers. */
const OUTCOME_LABELS: Record<NonNullable<DictationLineState>, string> = {
  "typed-right": ", tự gõ đúng",
  "answer-seen": ", đã xem đáp án",
  repeated: ", dòng lặp",
};

/**
 * A mark for each line: filled once typed right, paler with the answer
 * seen, faint for a repeated line of a song, and darker for the one shown.
 * Pressing a mark goes to its line.
 */
function LinesDone({
  outcomes,
  position,
  onPick,
}: {
  outcomes: DictationLineState[];
  position: number;
  onPick: (position: number) => void;
}) {
  const typedRight = outcomes.filter((outcome) => outcome === "typed-right").length;
  const typedLines = typedLineCount(outcomes);
  return (
    <div
      role="group"
      aria-label={`Các câu, tự gõ đúng ${typedRight}/${typedLines} câu`}
      className="flex gap-1"
    >
      {outcomes.map((outcome, i) => (
        <Tooltip key={i}>
          <TooltipTrigger
            render={
              // Taller than its mark, 24px as WCAG asks, so a finger can press it.
              <Button
                variant="ghost"
                className="group h-6 min-w-0 flex-1 rounded-full p-0 hover:bg-transparent dark:hover:bg-transparent"
                aria-label={`Câu ${i + 1}${outcome ? OUTCOME_LABELS[outcome] : ""}`}
                aria-current={i === position ? "true" : undefined}
                onMouseDown={keepFocus}
                onClick={() => onPick(i)}
              />
            }
          >
            <span
              className={cn(
                "h-1.5 w-full rounded-full transition-colors duration-200",
                outcome === "typed-right"
                  ? "bg-primary group-hover:bg-primary/80"
                  : outcome === "answer-seen"
                    ? "bg-primary/40 group-hover:bg-primary/30"
                    : i === position
                      ? "bg-foreground/40"
                      : outcome === "repeated"
                        ? "bg-foreground/20 group-hover:bg-foreground/30"
                        : "bg-foreground/10 group-hover:bg-foreground/25",
              )}
            />
          </TooltipTrigger>
          <TooltipContent>Câu {i + 1}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

/**
 * Which line is shown, such as "3 / 21". The marks below go to the others;
 * a screen reader hears it from the card's name.
 */
function LineCount({ count, position }: { count: number; position: number }) {
  return (
    <p aria-hidden className="text-base font-medium tabular-nums">
      {position + 1} / {count}
    </p>
  );
}

/** Small beside the box, but 44px tall under a finger: these are pressed most when a line goes wrong. */
const TOUCH_HELP = "pointer-coarse:h-11 pointer-coarse:px-3";

/**
 * Help with a line not yet finished: the right words at the mistake, the
 * whole line, or skipping it, each counting it as a line whose answer was
 * seen.
 */
function AnswerControls({
  canReveal,
  wholeShown,
  onReveal,
  onShowWhole,
  onSkip,
}: {
  canReveal: boolean;
  wholeShown: boolean;
  onReveal: () => void;
  onShowWhole: () => void;
  onSkip: () => void;
}) {
  return (
    // Outlined, with an icon each: as ghost buttons they read as plain text.
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
      {canReveal && (
        <Button variant="outline" size="sm" className={TOUCH_HELP} onMouseDown={keepFocus} onClick={onReveal}>
          <Lightbulb data-icon="inline-start" aria-hidden />
          Hiện đáp án
        </Button>
      )}
      {!wholeShown && (
        <Button variant="outline" size="sm" className={TOUCH_HELP} onMouseDown={keepFocus} onClick={onShowWhole}>
          <Eye data-icon="inline-start" aria-hidden />
          Hiện cả câu
        </Button>
      )}
      <Button variant="outline" size="sm" className={TOUCH_HELP} onMouseDown={keepFocus} onClick={onSkip}>
        <SkipForward data-icon="inline-start" aria-hidden />
        Bỏ qua câu
      </Button>
    </div>
  );
}
