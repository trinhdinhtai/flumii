import { useId, useOptimistic, useState, useTransition, type FormEvent } from "react";
import type { PressedWord, WordListSummary } from "@flumii/core";
import { partOfSpeechLabel } from "@flumii/core/part-of-speech";
import { Bookmark, BookmarkCheck, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Saving } from "@/lib/flumii";
import { ask } from "@/lib/messages";

/** As the app says it (word-list-controls.tsx). */
const NO_ANSWER = "Chưa lưu được. Hãy kiểm tra kết nối mạng rồi thử lại.";

const unreachable = () => ({ status: "unreachable" }) as const;

/** The Learner's Word Lists, and whom to tell once saving a Word says more of them. */
export type Lists = {
  lists: WordListSummary[];
  /** Told the lists as they are after each try. */
  onLists: (lists: WordListSummary[]) => void;
  onSignedOut: () => void;
};

/**
 * Saves a Word to the Learner's lists, as the Dictionary's menu does: every
 * list, ticked where the Word is, and a way to save it to a new one. Folded
 * in the card, not over it: a menu could not reach out of the card's frame.
 */
export function SaveWord({ word, lists, onLists, onSignedOut }: { word: PressedWord } & Lists) {
  /** The lists that hold the Word, as far as Flumii has said. */
  const [holding, setHolding] = useState(word.listIds);
  const [shown, setShown] = useOptimistic(holding, withList);
  const [, startTransition] = useTransition();
  /** The form for a new list; once "closed", the button in its place takes the focus back. */
  const [form, setForm] = useState<"unopened" | "open" | "closed">("unopened");
  const [error, setError] = useState<{ text: string; ofName: boolean } | null>(null);
  /** Whether there was no room for a new list, so the Word went to Đã lưu. */
  const [fellBack, setFellBack] = useState(false);
  const id = useId();

  // A list deleted elsewhere holds nothing.
  const saved = lists.some((list) => shown.includes(list.id));
  const label = `“${word.term}” (${partOfSpeechLabel(word.partOfSpeech)})`;

  function clearNotices() {
    setError(null);
    setFellBack(false);
  }

  /**
   * Takes in an answer other than "saved" and tells the Learner, unless
   * `done` finds in the lists that hold the Word now that it was saved after
   * all: an answer can get lost on its way back.
   */
  async function takeRefusal(
    answer: Exclude<Saving, { status: "saved" }>,
    ofName: boolean,
    done: (holding: string[]) => boolean,
  ): Promise<boolean> {
    if (answer.status === "signed-out") {
      onSignedOut();
      return false;
    }
    if (answer.status === "refused") {
      onLists(answer.lists);
      setError({ text: answer.error, ofName });
      return false;
    }
    const now = await ask({ type: "look-up", text: word.term }).catch(unreachable);
    if (now.status === "found") {
      const found = now.parts.flatMap((part) => part.words).find(({ id }) => id === word.id);
      onLists(now.lists);
      if (found) setHolding(found.listIds);
      if (found && done(found.listIds)) return true;
    }
    setError({ text: NO_ANSWER, ofName: false });
    return false;
  }

  function toggle(listId: string, into: boolean) {
    clearNotices();
    startTransition(async () => {
      setShown({ listId, into });
      const answer = await ask({ type: "save-word", wordId: word.id, listId, saved: into }).catch(unreachable);
      if (answer.status === "saved") {
        onLists(answer.lists);
        setHolding((now) => withList(now, { listId, into }));
      } else {
        await takeRefusal(answer, false, (now) => now.includes(listId) === into);
      }
    });
  }

  async function saveToNew(name: string) {
    clearNotices();
    const known = lists.map((list) => list.id);
    const answer = await ask({ type: "save-word-to-new-list", wordId: word.id, name }).catch(unreachable);
    if (answer.status === "saved") {
      onLists(answer.lists);
      setHolding((now) => withList(now, { listId: answer.listId, into: true }));
      setFellBack(answer.fellBack);
    } else if (!(await takeRefusal(answer, true, (now) => now.some((id) => !known.includes(id))))) {
      return;
    }
    setForm((now) => (now === "open" ? "closed" : now));
  }

  return (
    <div className="flex flex-col gap-2">
      <Collapsible onOpenChange={() => setForm("unopened")}>
        <CollapsibleTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              aria-label={saved ? `Đã lưu ${label}` : `Lưu ${label}`}
              className={saved ? "-ml-2.5 text-primary" : "-ml-2.5 text-muted-foreground"}
            />
          }
        >
          {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
          {saved ? "Đã lưu" : "Lưu"}
        </CollapsibleTrigger>
        {/* Not read out as it opens, as what else comes into the card is. */}
        <CollapsibleContent aria-live="off" className="flex flex-col gap-2 rounded-lg border p-3">
          <p id={`${id}-label`} className="text-xs font-medium text-muted-foreground">
            Lưu vào danh sách
          </p>
          <ul aria-labelledby={`${id}-label`} className="-mx-3 flex max-h-44 flex-col overflow-y-auto px-3">
            {lists.map((list) => (
              <li key={list.id}>
                <Label className="min-h-8 cursor-pointer font-normal">
                  <Checkbox
                    checked={shown.includes(list.id)}
                    onCheckedChange={(checked) => toggle(list.id, checked)}
                  />
                  <span className="min-w-0 truncate leading-normal">{list.name}</span>
                </Label>
              </li>
            ))}
          </ul>
          {form === "open" ? (
            <NewList
              save={saveToNew}
              errorId={error?.ofName ? `${id}-error` : undefined}
              onCancel={() => {
                clearNotices();
                setForm("closed");
              }}
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 self-start"
              autoFocus={form === "closed"}
              onClick={() => {
                clearNotices();
                setForm("open");
              }}
            >
              <Plus aria-hidden />
              Danh sách mới…
            </Button>
          )}
        </CollapsibleContent>
      </Collapsible>
      {/* Outside what folds: a save may fail once the Learner has folded it. */}
      <p id={`${id}-error`} role="alert" className="text-destructive empty:hidden">
        {error?.text}
      </p>
      <p role="status" className="empty:hidden">
        {fellBack && `Bạn đã có đủ danh sách nên “${word.term}” được lưu vào “Đã lưu”.`}
      </p>
    </div>
  );
}

function withList(listIds: string[], { listId, into }: { listId: string; into: boolean }) {
  const others = listIds.filter((id) => id !== listId);
  return into ? [...others, listId] : others;
}

/** Asks for the name of a new list to save the Word to; `errorId` is what says the last one will not do. */
function NewList({
  save,
  errorId,
  onCancel,
}: {
  save: (name: string) => Promise<void>;
  errorId: string | undefined;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const id = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const name = String(new FormData(event.currentTarget).get("name"));
    startTransition(() => save(name));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Label htmlFor={id}>Tên danh sách mới</Label>
      <Input
        id={id}
        name="name"
        autoFocus
        autoComplete="off"
        className="text-sm"
        placeholder="Ví dụ: Từ gặp khi đi làm"
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          Tạo và lưu
        </Button>
        <Button variant="ghost" size="sm" disabled={pending} onClick={onCancel}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}
