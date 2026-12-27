"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import type { LibraryWord } from "@flumii/core";
import {
  addWordAction,
  moveDeckWordAction,
  removeDeckWordAction,
  type AddWordState,
} from "../../deck-word-actions";
import { ContentFields, TermFields } from "../../../thu-vien-tu/word-fields";

/**
 * The Words of the Deck `slug` in Deck order, each with buttons to move it
 * up or down, edit it in the library, or take it out of the Deck.
 */
export function DeckWordList({
  slug,
  words,
}: {
  slug: string;
  words: LibraryWord[];
}) {
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<void>) {
    setFailed(false);
    startTransition(async () => {
      try {
        await action();
      } catch {
        setFailed(true);
      }
    });
  }

  if (words.length === 0) {
    return <p className="text-muted-foreground">Bộ chưa có từ nào.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Không cập nhật được bộ từ. Hãy tải lại trang và thử lại.
        </p>
      )}
      <ol className="divide-y divide-foreground/10 rounded-xl bg-card ring-1 ring-foreground/10">
        {words.map((word, index) => (
          <li key={word.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="w-8 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate">
                <span className="font-medium">{word.term}</span>{" "}
                <span className="text-sm text-muted-foreground">
                  ({partOfSpeechLabel(word.partOfSpeech)})
                </span>
              </p>
              <p className="truncate text-sm text-muted-foreground">{word.meaning}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Đưa "${word.term}" lên trên`}
                disabled={pending || index === 0}
                onClick={() => run(() => moveDeckWordAction(slug, word.id, index - 1))}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Đưa "${word.term}" xuống dưới`}
                disabled={pending || index === words.length - 1}
                onClick={() => run(() => moveDeckWordAction(slug, word.id, index + 1))}
              >
                <ArrowDown />
              </Button>
              <Link
                href={`/quan-ly/thu-vien-tu/${word.id}`}
                aria-label={`Sửa "${word.term}" trong thư viện từ`}
                className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              >
                <Pencil />
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Gỡ "${word.term}" khỏi bộ`}
                disabled={pending}
                onClick={() => run(() => removeDeckWordAction(slug, word.id))}
              >
                <X />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">
        Gỡ từ khỏi bộ không xoá từ khỏi thư viện và không ảnh hưởng thẻ ôn tập
        của người học.
      </p>
    </div>
  );
}

/**
 * Adds a Word to the Deck `slug`: the Operator gives its term and part of
 * speech, then adds the Library Word that has them or, when there is none,
 * writes a new one.
 */
export function AddWordForm({ slug }: { slug: string }) {
  const [state, formAction, pending] = useActionState(
    (previous: AddWordState, formData: FormData) =>
      addWordAction(slug, previous, formData),
    { round: 0, step: "find" } satisfies AddWordState,
  );

  return (
    <form
      key={state.round}
      action={formAction}
      className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5"
    >
      <h2 className="font-medium">Thêm từ vào bộ</h2>
      {state.step === "existing" ? (
        <ExistingWord word={state.word} />
      ) : (
        <TermFields
          word={state.step === "new" ? state : undefined}
          disabled={pending}
        />
      )}
      {state.step === "new" && (
        <>
          <p className="text-sm text-muted-foreground">
            Thư viện chưa có từ này. Điền nội dung để tạo từ mới và thêm vào bộ.
          </p>
          <ContentFields disabled={pending} />
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {state.step === "find" && (
          <Button type="submit" variant="outline" name="intent" value="find" disabled={pending}>
            <Search />
            Tìm trong thư viện
          </Button>
        )}
        {state.step === "existing" && (
          <Button type="submit" name="intent" value="add" disabled={pending}>
            <Plus />
            Thêm từ có sẵn vào bộ
          </Button>
        )}
        {state.step === "new" && (
          <Button type="submit" name="intent" value="create" disabled={pending}>
            <Plus />
            Tạo từ và thêm vào bộ
          </Button>
        )}
        {state.step !== "find" && (
          <Button
            type="submit"
            name="intent"
            value="cancel"
            variant="ghost"
            formNoValidate
            disabled={pending}
          >
            Huỷ
          </Button>
        )}
        <p aria-live="polite" className="text-sm">
          {state.error ? (
            <span className="text-destructive">{state.error}</span>
          ) : (
            state.added && (
              <span className="text-muted-foreground">
                Đã thêm &ldquo;{state.added}&rdquo; vào bộ.
              </span>
            )
          )}
        </p>
      </div>
    </form>
  );
}

/** The Library Word offered instead of writing the same Word again. */
function ExistingWord({ word }: { word: LibraryWord }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3">
      <p className="text-sm text-muted-foreground">
        Thư viện đã có từ này, hãy dùng lại thay vì tạo bản trùng:
      </p>
      <p>
        <span className="font-medium">{word.term}</span>{" "}
        <span className="text-sm text-muted-foreground">
          ({partOfSpeechLabel(word.partOfSpeech)}) {word.ipaUk}
        </span>
      </p>
      <p>{word.meaning}</p>
      <p className="text-sm text-muted-foreground italic">{word.example}</p>
    </div>
  );
}
