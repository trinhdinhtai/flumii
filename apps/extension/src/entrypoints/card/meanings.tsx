import { Fragment } from "react";
import type { Accent, PressedWord, PressedWordPart } from "@flumii/core";
import { partOfSpeechLabel } from "@flumii/core/part-of-speech";
import { pressedText, writtenPart } from "@flumii/core/pressed-text";
import { PenLine, Plus, Sparkles, Volume2 } from "lucide-react";
import { WordDefinition } from "@/components/word-definition";
import { WordTags } from "@/components/word-tags";
import { Button } from "@/components/ui/button";
import { SaveWord, type Lists } from "./save-word";

/** What the Dictionary has for `text`: each part of it, as "do" and "not" for "don't". */
export function Meanings({
  text,
  parts,
  accent,
  canDraftWords,
  onWrite,
  ...lists
}: {
  text: string;
  parts: PressedWordPart[];
  accent: Accent;
  /** Whether AI is set up to draft Words. */
  canDraftWords: boolean;
  /** Opens the form to write a Word for a part of `text`; with `draft`, AI drafts it at once. */
  onWrite: (part: string, draft: boolean) => void;
} & Lists) {
  if (parts.length === 0) {
    const write = (draft: boolean) => onWrite(pressedText(text), draft);
    return <Missing written={text} canDraftWords={canDraftWords} onWrite={write} />;
  }
  return parts.map((part) => {
    const written = writtenPart(text, part.text);
    const write = (draft: boolean) => onWrite(part.text, draft);
    if (part.words.length === 0) {
      return <Missing key={part.text} written={written} canDraftWords={canDraftWords} onWrite={write} />;
    }
    const said = saidAlike(part.words, accent).map((words, i, all) => {
      const [{ id, term, viaBaseForm }] = words;
      // Said once for each Base Form, however many ways it is read.
      const form = viaBaseForm && term !== all[i - 1]?.[0].term ? written : null;
      return <Said key={id} words={words} form={form} accent={accent} {...lists} />;
    });
    return (
      <Fragment key={part.text}>
        {said}
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Thêm “${written}” với loại từ khác`}
          className="-ml-2.5 self-start text-muted-foreground"
          onClick={() => write(false)}
        >
          <Plus aria-hidden />
          Thêm loại từ khác
        </Button>
      </Fragment>
    );
  });
}

/** Says the library has no `written`, and offers to add it: drafted by AI, where that is set up, or written by hand. */
function Missing({
  written,
  canDraftWords,
  onWrite,
}: {
  written: string;
  canDraftWords: boolean;
  onWrite: (draft: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        Thư viện chưa có từ “<span lang="en">{written}</span>”.
      </p>
      <div className="flex flex-col gap-2">
        {canDraftWords && (
          <Button aria-label={`Soạn từ “${written}” bằng AI`} onClick={() => onWrite(true)}>
            <Sparkles aria-hidden />
            Soạn bằng AI
          </Button>
        )}
        <Button
          variant={canDraftWords ? "outline" : "default"}
          aria-label={`Tự viết từ “${written}”`}
          onClick={() => onWrite(false)}
        >
          <PenLine aria-hidden />
          Tự viết từ này
        </Button>
      </div>
    </div>
  );
}

const ipaOf = (word: PressedWord, accent: Accent) => (accent === "uk" ? word.ipaUk : word.ipaUs);
const audioOf = (word: PressedWord, accent: Accent) => (accent === "uk" ? word.audioUk : word.audioUs);

/** `words` by term and IPA, in their order: "record" the noun is not said as the verb is. */
function saidAlike(words: PressedWord[], accent: Accent): PressedWord[][] {
  return [...Map.groupBy(words, (word) => `${word.term} ${ipaOf(word, accent)}`).values()];
}

/** Words written and said alike, under how that is, after a line on their Base Form when `form` is a form of it. */
function Said({
  words,
  form,
  accent,
  ...lists
}: { words: PressedWord[]; form: string | null; accent: Accent } & Lists) {
  const [{ term }] = words;
  const ipa = ipaOf(words[0], accent);
  const audio = words.map((word) => audioOf(word, accent)).find(Boolean);
  return (
    <section className="flex flex-col gap-2 not-first:border-t not-first:pt-3">
      <div>
        {form && (
          <p className="text-muted-foreground">
            <span lang="en">{form}</span> là một dạng của{" "}
            <span lang="en" className="font-semibold text-foreground">
              {term}
            </span>
          </p>
        )}
        <div className="flex min-h-9 flex-wrap items-center gap-x-2">
          <h2 lang="en" className="min-w-0 text-lg leading-tight font-semibold wrap-break-word">
            {term}
          </h2>
          {ipa && (
            <span lang="en" className="text-muted-foreground">
              {ipa}
            </span>
          )}
          {audio && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Nghe ${term}, ${accent === "uk" ? "giọng Anh-Anh" : "giọng Anh-Mỹ"}`}
              onClick={() => play(audio)}
            >
              <Volume2 aria-hidden />
            </Button>
          )}
        </div>
      </div>
      <ul className="flex flex-col gap-3">
        {words.map((word) => (
          <li key={word.id} className="flex flex-col gap-0.5">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{partOfSpeechLabel(word.partOfSpeech)}</span>
              <WordTags word={word} />
            </p>
            <p className="text-base text-pretty">{word.meaning}</p>
            <WordDefinition word={word} />
            <SaveWord word={word} {...lists} />
          </li>
        ))}
      </ul>
    </section>
  );
}

let player: HTMLAudioElement | undefined;
/** Seconds of silence before each Word, skipped as the app does (word-audio-button.tsx). */
const LEAD_IN = 0.07;

/**
 * Plays `url`, cutting off what was playing; pressed again while it plays, it
 * goes on. A file that will not play is left silent.
 */
function play(url: string) {
  player ??= new Audio();
  if (player.src === url && !player.paused && !player.ended) return;
  if (player.src !== url) player.src = url;
  player.currentTime = LEAD_IN;
  player.play().catch(() => {});
}
