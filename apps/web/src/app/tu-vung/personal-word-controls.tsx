"use client";

import {
  useActionState,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  BookA,
  BookmarkX,
  CopyPlus,
  EllipsisVertical,
  LoaderCircle,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useOpenDictionary } from "@/app/dictionary-context";
import { useNewWord, type NewWord } from "@/app/new-word-context";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import {
  DEFINITION_MAX_LENGTH,
  PARTS_OF_SPEECH,
  type PersonalWordInput,
  type WordDraft,
  type WordListSummary,
} from "@flumii/core";
import {
  addPersonalWordAction,
  deletePersonalWordAction,
  draftWordsAction,
  editPersonalWordAction,
  wordDraftAllowanceAction,
  type PersonalWordFormState,
} from "./personal-word-actions";
import { setWordSavedAction } from "./word-list-actions";

const PART_OF_SPEECH_ITEMS = PARTS_OF_SPEECH.map((value) => ({
  value,
  label: partOfSpeechLabel(value),
}));

/** What a Personal Word needs, in the order of the form, and what to say without it. */
const REQUIRED = {
  term: "Hãy nhập từ.",
  partOfSpeech: "Hãy chọn loại từ.",
  meaning: "Hãy nhập nghĩa.",
} as const;
type RequiredField = keyof typeof REQUIRED;

const FIELDS = [
  "term",
  "partOfSpeech",
  "meaning",
  "ipaUk",
  "ipaUs",
  "example",
  "exampleTranslation",
  "definition",
  "definitionTranslation",
] as const satisfies (keyof PersonalWordInput)[];

/** What the form's fields hold in `data`. */
function fieldsOf(data: FormData) {
  return Object.fromEntries(
    FIELDS.map((name) => [name, String(data.get(name) ?? "")]),
  ) as Required<PersonalWordInput>;
}

/** In a drawer, as tall as a thumb needs; in a dialog, as every field is. */
const TOUCH_TRIGGER = "w-full max-lg:text-base max-lg:data-[size=default]:h-11";

/** For what a phone's keyboard would "correct": an English word, its sound. */
const AS_TYPED = {
  autoCapitalize: "none",
  autoCorrect: "off",
  autoComplete: "off",
  spellCheck: false,
} as const;

/** Said when a save got no answer, as offline: left to throw, it would take the page down, and what is written with it. */
const NOT_SAVED = "Chưa lưu được từ. Hãy kiểm tra kết nối mạng rồi thử lại.";

type WordAction = (
  previous: PersonalWordFormState,
  formData: FormData,
) => Promise<PersonalWordFormState>;

/** The Learner's own Word, to edit. */
type PersonalWordValues = Required<PersonalWordInput> & { id: string };

/**
 * The two ways to add a Word: find one in the Dictionary, which saves it to
 * any list, or write a Personal Word into the list `listId`, or into one the
 * Learner picks from `lists` where no list is open. `primary` where adding
 * is the screen's main action: the Dictionary, which most Words come from,
 * is then its one amber button, and the two stand apart.
 */
export function AddWordButtons(
  props: { primary?: boolean } & (
    | { listId: string; lists?: never }
    | { listId?: never; lists: WordListSummary[] }
  ),
) {
  const { listId, lists, primary = false } = props;
  const [open, setOpen] = useState(false);
  const openDictionary = useOpenDictionary();
  const { canDraftWords } = useNewWord();
  const buttons = (
    <>
      <Button variant={primary ? "default" : "outline"} size="lg" onClick={openDictionary}>
        <BookA aria-hidden />
        Thêm từ từ điển
      </Button>
      <Button variant="outline" size="lg" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Thêm từ của bạn
      </Button>
    </>
  );
  // On the narrowest phones the labels need the room of the icons.
  const fit = "max-sm:w-full max-sm:*:flex-1 max-[400px]:[&_svg]:hidden";
  return (
    <>
      {primary ? (
        <div role="group" aria-label="Thêm từ" className={`flex gap-2 ${fit}`}>
          {buttons}
        </div>
      ) : (
        <ButtonGroup aria-label="Thêm từ" className={fit}>
          {buttons}
        </ButtonGroup>
      )}
      <PersonalWordDialog
        open={open}
        onOpenChange={setOpen}
        title="Thêm từ mới"
        description="Thêm một từ thư viện chưa có."
        submitLabel="Thêm từ"
        action={(previous, formData) =>
          addPersonalWordAction(listId ?? String(formData.get("listId")), previous, formData)
        }
        saveExistingTo={listId}
        lists={lists}
        canDraft={canDraftWords}
      />
    </>
  );
}

/**
 * The form to write the Personal Word `word` into a list the Learner picks
 * from `lists`, "Đã lưu" first: opened from the Dictionary, or from a word
 * pressed in a Dictation Line. With `word.draft`, AI drafts it as it opens.
 */
export function NewWordDialog({
  open,
  onOpenChange,
  word: { draft, returnTo, ...initial },
  lists,
  canDraft,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  word: NewWord;
  lists: WordListSummary[] | null;
  canDraft: boolean;
}) {
  return (
    <PersonalWordDialog
      open={open}
      onOpenChange={onOpenChange}
      // Waits for the lists, which say where the Word goes.
      loading={lists ? undefined : "Đang tải danh sách của bạn…"}
      title="Thêm từ mới"
      description="Thêm một từ thư viện chưa có."
      submitLabel="Thêm từ"
      action={(previous, formData) =>
        addPersonalWordAction(String(formData.get("listId")), previous, formData)
      }
      lists={lists ?? undefined}
      initial={initial}
      finalFocus={returnTo}
      canDraft={canDraft}
      draftOnOpen={draft && canDraft}
    />
  );
}

/**
 * PersonalWordForm in a dialog. Once something is written in it, by the
 * Learner or by AI, closing asks first: a swipe or a click outside is
 * easily an accident, and a draft costs one of the day's tries.
 */
function PersonalWordDialog({
  open,
  onOpenChange,
  loading,
  finalFocus,
  ...form
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown in place of the form while what it needs is on its way. */
  loading?: string;
  /** Where focus goes as it closes; what had it before when left out. */
  finalFocus?: React.RefObject<HTMLElement | null>;
} & Omit<React.ComponentProps<typeof PersonalWordForm>, "onWritten" | "onDone">) {
  const [written, setWritten] = useState(false);
  const [asking, setAsking] = useState(false);

  function close() {
    setWritten(false);
    setAsking(false);
    onOpenChange(false);
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next, details) => {
        if (next) return onOpenChange(true);
        if (!written) return close();
        details.cancel();
        // After this event, else the Escape that asks also closes the question.
        setTimeout(() => setAsking(true));
      }}
    >
      <ResponsiveDialogContent finalFocus={finalFocus} className="sm:max-w-lg">
        {/* Mounted only while open, so each opening starts afresh. */}
        {loading ? (
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{form.title}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{loading}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
        ) : (
          <PersonalWordForm {...form} onWritten={() => setWritten(true)} onDone={close} />
        )}

        <ResponsiveDialog alert open={asking} onOpenChange={setAsking}>
          <ResponsiveDialogContent>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>
                {form.word ? "Bỏ những gì vừa sửa?" : "Bỏ từ đang soạn?"}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {form.word
                  ? "Từ sẽ giữ nguyên như trước khi sửa."
                  : "Những gì bạn đã nhập sẽ mất."}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <ResponsiveDialogFooter>
              <ResponsiveDialogClose render={<Button variant="outline" />}>
                {form.word ? "Sửa tiếp" : "Soạn tiếp"}
              </ResponsiveDialogClose>
              <Button variant="destructive" onClick={close}>
                Bỏ
              </Button>
            </ResponsiveDialogFooter>
          </ResponsiveDialogContent>
        </ResponsiveDialog>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/**
 * What can be done with a Word in the list `listId`: adding it to the
 * Learner's other lists, taking it out, which keeps its Card, and for one
 * of the Learner's own, Sửa and Xoá.
 */
export function WordMenu({
  listId,
  word,
  otherLists,
  holding,
}: {
  listId: string;
  word: PersonalWordValues & { personal: boolean };
  /** The Learner's lists besides `listId`. */
  otherLists: { id: string; name: string }[];
  /** The ids of the lists that hold the Word now. */
  holding: string[];
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  const [held, setHeld] = useOptimistic(
    holding,
    (current: string[], change: { listId: string; saved: boolean }) =>
      change.saved ? [...current, change.listId] : current.filter((id) => id !== change.listId),
  );

  function toggle(otherId: string, saved: boolean) {
    startTransition(async () => {
      setHeld({ listId: otherId, saved });
      const result = await setWordSavedAction(word.id, otherId, saved);
      setNotice(result.error);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Tuỳ chọn cho “${word.term}”`}
              className="text-muted-foreground hover:text-foreground"
            />
          }
        >
          <EllipsisVertical aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {word.personal && (
            <DropdownMenuItem onClick={() => setEditing(true)}>
              <Pencil aria-hidden />
              Sửa từ
            </DropdownMenuItem>
          )}
          {otherLists.length > 0 && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <CopyPlus aria-hidden />
                Thêm vào danh sách
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-56">
                {otherLists.map((list) => (
                  <DropdownMenuCheckboxItem
                    key={list.id}
                    checked={held.includes(list.id)}
                    onCheckedChange={(checked) => toggle(list.id, checked)}
                    closeOnClick={false}
                  >
                    <span className="truncate">{list.name}</span>
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          <DropdownMenuItem
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await setWordSavedAction(word.id, listId, false);
              })
            }
          >
            <BookmarkX aria-hidden />
            Bỏ khỏi danh sách
          </DropdownMenuItem>
          {word.personal && (
            <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
              <Trash2 aria-hidden />
              Xoá từ
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <PersonalWordDialog
        open={editing}
        onOpenChange={setEditing}
        title="Sửa từ"
        description="Tiến độ học và lịch ôn tập của từ vẫn giữ nguyên."
        submitLabel="Lưu"
        word={word}
        action={(previous, formData) => editPersonalWordAction(word.id, previous, formData)}
      />

      <ResponsiveDialog
        alert
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open);
          if (!open) setError(null);
        }}
      >
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Xoá từ “{word.term}”?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Từ sẽ bị xoá khỏi mọi danh sách của bạn, cùng tiến độ học và lịch
              ôn tập của nó. Không thể hoàn tác.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await deletePersonalWordAction(word.id);
                  setError(result.error);
                  if (!result.error) setDeleting(false);
                })
              }
            >
              Xoá từ
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog alert open={notice !== null} onOpenChange={(open) => !open && setNotice(null)}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Thêm vào danh sách</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{notice}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button />}>Đã hiểu</ResponsiveDialogClose>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

/**
 * The fields of a Personal Word, sent with `action`. When the Word exists
 * already and `saveExistingTo` is given, or a list is picked from `lists`,
 * offers to save that one there. With `canDraft`, AI can fill the fields in
 * from the term.
 */
function PersonalWordForm({
  title,
  description,
  submitLabel,
  word,
  action,
  saveExistingTo,
  lists,
  initial,
  canDraft = false,
  draftOnOpen = false,
  onWritten,
  onDone,
}: {
  title: string;
  description: string;
  submitLabel: string;
  word?: PersonalWordValues;
  action: WordAction;
  saveExistingTo?: string;
  /** The lists to pick from, sent as `listId`; "Đã lưu" is picked first. */
  lists?: WordListSummary[];
  /** What to start a new Word with. */
  initial?: Pick<PersonalWordInput, "term" | "example" | "exampleTranslation">;
  canDraft?: boolean;
  draftOnOpen?: boolean;
  /** Something was typed, picked or drafted. */
  onWritten: () => void;
  onDone: () => void;
}) {
  // A draft picked since the last send fills the fields in.
  const [filled, setFilled] = useState<PersonalWordInput | null>(null);
  // The part of speech of the draft picked: there is one draft for each.
  const [picked, setPicked] = useState<string | null>(null);
  const [fills, setFills] = useState(0);
  // Whether the word was changed since it was refused: the refusal was of another one.
  const [outdated, setOutdated] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: PersonalWordFormState, formData: FormData) => {
      const next = await action(previous, formData).catch(
        (): PersonalWordFormState => ({ error: NOT_SAVED, values: fieldsOf(formData) }),
      );
      if (!next.error) onDone();
      else setFilled(null);
      setOutdated(false);
      return next;
    },
    { error: null },
  );
  const [listId, setListId] = useState(
    () => (lists?.find((list) => list.saved) ?? lists?.[0])?.id ?? "",
  );
  // Kept here, as a Select's default value may not change once it is shown.
  const [partOfSpeech, setPartOfSpeech] = useState<string | null>(word?.partOfSpeech || null);
  // What was left empty at the last send and still is.
  const [missing, setMissing] = useState<RequiredField[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const termInput = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  // The fields the Learner wrote in, which a draft must not write over.
  const typed = useRef(new Set<string>());
  // The drafts left for another, as the Learner had changed them.
  const changed = useRef(new Map<string, PersonalWordInput>());
  const draftedTerm = useRef<string | null>(null);
  const drafter = useWordDrafter(canDraft, draftOnOpen, termInput, takeDrafts);

  function fill(next: PersonalWordInput) {
    setFilled(next);
    setPartOfSpeech(next.partOfSpeech);
    setFills((n) => n + 1);
    setMissing([]);
    setOutdated(true);
    onWritten();
  }

  /**
   * Fills in the draft for the part of speech picked, else the first, around
   * what the Learner wrote; but what they wrote for another term goes.
   * Only calls state setters and refs, as useWordDrafter needs.
   */
  function takeDrafts(drafts: WordDraft[]) {
    if (!form.current) return;
    const now = fieldsOf(new FormData(form.current));
    const draft = drafts.find((d) => d.partOfSpeech === now.partOfSpeech) ?? drafts[0];
    const term = draft.term.toLowerCase();
    if (draftedTerm.current !== null && draftedTerm.current !== term) typed.current.clear();
    draftedTerm.current = term;
    changed.current.clear();
    const next: PersonalWordInput = { ...draft };
    for (const name of FIELDS) {
      if (name !== "term" && name !== "partOfSpeech" && typed.current.has(name) && now[name]) {
        next[name] = now[name];
      }
    }
    // The example the Learner wrote keeps its own translation: the draft's is of another sentence.
    if (typed.current.has("example") && now.example) next.exampleTranslation = now.exampleTranslation;
    setPicked(draft.partOfSpeech);
    fill(next);
  }

  /** Changes to another draft; coming back finds this one as it was left. */
  function pickDraft(draft: WordDraft) {
    if (form.current && picked) changed.current.set(picked, fieldsOf(new FormData(form.current)));
    setPicked(draft.partOfSpeech);
    fill(changed.current.get(draft.partOfSpeech) ?? draft);
  }

  const refused = outdated ? null : state.error;
  const existing = outdated ? undefined : state.existing;
  const saveTo = lists ? listId : saveExistingTo;
  // React empties the form after each send; an error shows what was sent again.
  const values: PersonalWordInput | undefined =
    filled ?? state.values ?? word ?? (initial && { partOfSpeech: "", meaning: "", ...initial });

  const errorOf = (name: RequiredField) => (missing.includes(name) ? REQUIRED[name] : undefined);

  /** The Learner changed the field `name`: what was said of it no longer holds. */
  function changeField(name: string) {
    setMissing((names) => names.filter((n) => n !== name));
    if (name === "term" || name === "partOfSpeech") setOutdated(true);
    onWritten();
  }

  function checkRequired(event: React.SubmitEvent<HTMLFormElement>) {
    const sent = new FormData(event.currentTarget);
    const empty = (Object.keys(REQUIRED) as RequiredField[]).filter(
      (name) => !String(sent.get(name) ?? "").trim(),
    );
    setMissing(empty);
    // Enter in a field may send again while the first is on its way.
    if (pending || empty.length > 0) event.preventDefault();
    if (empty.length > 0) document.getElementById(`personal-word-${empty[0]}`)?.focus();
  }

  function saveExisting(wordId: string, listId: string) {
    startSaving(async () => {
      const result = await setWordSavedAction(wordId, listId, true).catch(() => ({ error: NOT_SAVED }));
      setSaveError(result.error);
      if (!result.error) onDone();
    });
  }

  return (
    <form
      ref={form}
      action={formAction}
      // What is missing is said here, in Vietnamese; the browser says it in its own language.
      noValidate
      onSubmit={checkRequired}
      onInput={(event) => {
        const { name } = event.target as HTMLInputElement;
        typed.current.add(name);
        changeField(name);
      }}
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>
      </ResponsiveDialogHeader>

      {/* The fields scroll on a phone; the title and the button stay put. */}
      <ResponsiveDialogBody>

        {lists && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="personal-word-listId">Lưu vào</Label>
            <Select
              name="listId"
              items={lists.map((list) => ({ value: list.id, label: list.name }))}
              value={listId}
              onValueChange={(value) => setListId(String(value))}
              required
            >
              <SelectTrigger id="personal-word-listId" className={TOUCH_TRIGGER}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {lists.map((list) => (
                  <SelectItem key={list.id} value={list.id} className="max-lg:min-h-11">
                    {list.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* A new set of fields for each draft picked, as they keep what is typed. */}
        <div key={fills} className="contents">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Từ"
            name="term"
            word={values}
            required
            autoFocus={!draftOnOpen}
            lang="en"
            {...AS_TYPED}
            placeholder="Ví dụ: onboarding"
            ref={termInput}
            error={errorOf("term")}
          />
          <div className="flex flex-col gap-2">
            <Label htmlFor="personal-word-partOfSpeech">Loại từ</Label>
            <Select
              name="partOfSpeech"
              items={PART_OF_SPEECH_ITEMS}
              value={partOfSpeech}
              onValueChange={(value) => {
                setPartOfSpeech(value);
                changeField("partOfSpeech");
              }}
              required
            >
              <SelectTrigger
                id="personal-word-partOfSpeech"
                className={TOUCH_TRIGGER}
                {...errorProps("partOfSpeech", errorOf("partOfSpeech"))}
              >
                <SelectValue placeholder="Chọn loại từ" />
              </SelectTrigger>
              <SelectContent>
                {PART_OF_SPEECH_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value} className="max-lg:min-h-11">
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError name="partOfSpeech" error={errorOf("partOfSpeech")} />
          </div>
        </div>
        {canDraft && (
          <WordDrafter drafter={drafter} picked={picked} onPick={pickDraft} />
        )}
        <Field
          label="Nghĩa"
          name="meaning"
          word={values}
          required
          placeholder="Ví dụ: sự hội nhập nhân viên mới"
          error={errorOf("meaning")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="IPA Anh (không bắt buộc)" name="ipaUk" word={values} {...AS_TYPED} />
          <Field label="IPA Mỹ (không bắt buộc)" name="ipaUs" word={values} {...AS_TYPED} />
        </div>
        <TextField label="Câu ví dụ (không bắt buộc)" name="example" word={values} lang="en" />
        <TextField label="Dịch câu ví dụ (không bắt buộc)" name="exampleTranslation" word={values} />
        <TextField
          label="Định nghĩa tiếng Anh (không bắt buộc)"
          name="definition"
          word={values}
          lang="en"
          maxLength={DEFINITION_MAX_LENGTH}
        />
        <TextField
          label="Định nghĩa tiếng Việt (không bắt buộc)"
          name="definitionTranslation"
          word={values}
          maxLength={DEFINITION_MAX_LENGTH}
        />
        </div>
      </ResponsiveDialogBody>

      {/* Always there, so a screen reader hears what appears; empty, it takes no room.
          Below what scrolls, so it is seen wherever the fields stand. */}
      <div aria-live="polite" className="flex flex-col items-start gap-2 text-sm empty:-mt-4">
        {refused && <p className="text-destructive">{refused}</p>}
        {existing && saveTo && (
          <div className="flex w-full flex-col items-start gap-2 rounded-lg bg-muted p-3">
            <p>
              <span lang="en" className="font-medium">
                {existing.term}
              </span>{" "}
              <span className="text-muted-foreground italic">
                {partOfSpeechLabel(existing.partOfSpeech)}
              </span>
            </p>
            <p>{existing.meaning}</p>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => saveExisting(existing.id, saveTo)}
            >
              Lưu từ này vào danh sách
            </Button>
            {saveError && <p className="text-destructive">{saveError}</p>}
          </div>
        )}
      </div>

      <ResponsiveDialogFooter>
        {/* Focusable while it waits, so focus is not lost when the word is refused. */}
        <Button type="submit" disabled={pending} focusableWhenDisabled>
          {pending && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
          {pending ? "Đang lưu…" : submitLabel}
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}

function Field({
  label,
  name,
  word,
  error,
  ...props
}: {
  label: string;
  name: keyof PersonalWordInput;
  word?: PersonalWordInput;
  error?: string;
} & Omit<React.ComponentProps<typeof Input>, "name" | "id" | "defaultValue">) {
  const id = `personal-word-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        defaultValue={word?.[name]}
        className="max-lg:h-11"
        {...errorProps(name, error)}
        {...props}
      />
      <FieldError name={name} error={error} />
    </div>
  );
}

/** Marks a field as wrong and ties it to its FieldError, read out as it takes focus. */
function errorProps(name: string, error: string | undefined) {
  return error
    ? { "aria-invalid": true, "aria-describedby": `personal-word-${name}-error` }
    : undefined;
}

function FieldError({ name, error }: { name: string; error: string | undefined }) {
  if (!error) return null;
  return (
    <p id={`personal-word-${name}-error`} className="text-sm text-destructive">
      {error}
    </p>
  );
}

/** The fewest tries left at which the Learner is told how many. */
const FEW_DRAFTS_LEFT = 5;

/**
 * Having AI draft the term in `termInput`: on a click, or once as the form
 * opens with `draftOnOpen`. Never two at once. `onDrafts` gets what came,
 * one draft or more.
 */
function useWordDrafter(
  canDraft: boolean,
  draftOnOpen: boolean,
  termInput: React.RefObject<HTMLInputElement | null>,
  onDrafts: (drafts: WordDraft[]) => void,
) {
  const [drafts, setDrafts] = useState<WordDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [drafting, startDrafting] = useTransition();
  const busy = useRef(false);

  // Only calls state setters and refs, so the first one serves for the opening draft.
  const draft = () => {
    const term = termInput.current?.value.trim() ?? "";
    if (busy.current) return;
    if (!term) {
      setError("Hãy nhập từ cần soạn trước.");
      termInput.current?.focus();
      return;
    }
    busy.current = true;
    setError(null);
    startDrafting(async () => {
      try {
        const result = await draftWordsAction(term).catch(() => ({
          error: "Chưa kết nối được tới AI. Hãy kiểm tra mạng rồi thử lại, hoặc tự điền.",
          remaining: undefined,
          drafts: undefined,
        }));
        if (result.remaining !== undefined) setRemaining(result.remaining);
        if (result.drafts) {
          setDrafts(result.drafts);
          onDrafts(result.drafts);
        } else {
          setError(result.error);
        }
      } finally {
        busy.current = false;
      }
    });
  };

  useEffect(() => {
    if (!canDraft) return;
    let live = true;
    void wordDraftAllowanceAction()
      .then((left) => {
        if (live && left !== null) setRemaining((known) => known ?? left);
      })
      .catch(() => {});
    // The Learner asked for it where they opened this form.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draftOnOpen) draft();
    return () => {
      live = false;
    };
    // Once, as the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { drafts, error, remaining, drafting, draft };
}

/**
 * The button to have AI draft the term, the drafts to pick from when there
 * are several, and how it went.
 */
function WordDrafter({
  drafter: { drafts, error, remaining, drafting, draft },
  picked,
  onPick,
}: {
  drafter: ReturnType<typeof useWordDrafter>;
  /** The part of speech of the draft in the form. */
  picked: string | null;
  onPick: (draft: WordDraft) => void;
}) {
  const none = remaining === 0;
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={draft}
        disabled={drafting || none}
        className="w-full max-lg:h-11"
      >
        {drafting ? (
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <Sparkles aria-hidden />
        )}
        {drafting ? "AI đang soạn…" : "Soạn bằng AI"}
      </Button>
      {drafts.length > 1 && (
        <ToggleGroup
          variant="outline"
          size="sm"
          aria-label="Chọn bản nháp của AI"
          value={picked ? [picked] : []}
          onValueChange={(value) => {
            const chosen = drafts.find((d) => d.partOfSpeech === value[0]);
            if (chosen) onPick(chosen);
          }}
          className="flex-wrap"
        >
          {drafts.map((d) => (
            <ToggleGroupItem key={d.partOfSpeech} value={d.partOfSpeech} className="h-auto py-1 max-lg:min-h-11">
              <span className="font-medium">{partOfSpeechLabel(d.partOfSpeech)}</span>
              <span className="text-muted-foreground">{d.meaning}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <div aria-live="polite" className="text-sm empty:hidden">
        {error && <p className="text-destructive">{error}</p>}
        {!error && drafts.length > 0 && (
          <p className="text-muted-foreground">AI có thể sai: hãy kiểm tra các ô trước khi lưu.</p>
        )}
        {!error && remaining !== null && remaining <= FEW_DRAFTS_LEFT && (
          <p className="text-muted-foreground">
            {none ? "Bạn đã hết lượt AI soạn từ hôm nay." : `Còn ${remaining} lượt AI soạn từ hôm nay.`}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * A Field for a sentence, which grows to show it all. It stays one line
 * of text, as every field is tidied into one: Enter sends the form, as in
 * the other fields, unless a Vietnamese keyboard is still composing a letter.
 */
function TextField({
  label,
  name,
  word,
  ...props
}: {
  label: string;
  name: keyof PersonalWordInput;
  word?: PersonalWordInput;
} & Omit<React.ComponentProps<typeof Textarea>, "name" | "id" | "defaultValue">) {
  const id = `personal-word-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        name={name}
        defaultValue={word?.[name]}
        rows={1}
        // As tall as an Input while it holds one line.
        className="min-h-8 resize-none py-[3px] leading-6 max-lg:min-h-11 max-lg:py-[9px]"
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        {...props}
      />
    </div>
  );
}
