import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { NotebookText } from "lucide-react";
import { WordLookUp } from "@/components/look-up/word-look-up";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import logoDark from "../../../../web/public/logo-flumii-dark.svg";
import logo from "../../../../web/public/logo-flumii.svg";
import { openSignIn, openWordLists, type SignIn } from "@/lib/flumii";
import { ask } from "@/lib/messages";
import { currentSite, type Site } from "@/lib/page-messages";
import { textForPopup } from "@/lib/text-for-popup";
import { textToLookUp } from "@/lib/selected-text";
import { buttonShowsOn, doubleClickLooksUp } from "@/lib/settings";

const UNREACHABLE: SignIn = { status: "unreachable" };

/**
 * What the toolbar icon opens: a field to look a word up in, for where nothing
 * can be chosen, as in a PDF; how words are looked up on pages; and whether the
 * Learner is signed in to Flumii.
 */
export function Popup() {
  const [signIn, setSignIn] = useState<SignIn | null>(null);

  function check() {
    ask({ type: "sign-in" }).then(setSignIn, () => setSignIn(UNREACHABLE));
  }
  useEffect(check, []);

  return (
    <main className="flex w-88 flex-col gap-4 p-4 text-sm">
      <h1>
        <picture>
          <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
          <img src={logo} alt="Flumii" className="h-9" />
        </picture>
      </h1>
      <LookUpField />
      <div className="flex flex-col gap-4 border-t pt-4">
        <SiteSwitch />
        <DoubleClickSwitch />
      </div>
      <div role="status" className="flex min-h-8 flex-col items-start gap-3 border-t pt-4">
        {signIn === null && <p className="text-muted-foreground">Đang kiểm tra đăng nhập…</p>}
        {signIn?.status === "signed-in" && <p>Bạn đã đăng nhập Flumii.</p>}
        {signIn?.status === "signed-out" && (
          <>
            <p>Bạn chưa đăng nhập Flumii.</p>
            <Button
              variant="outline"
              onClick={() => {
                openSignIn();
                window.close();
              }}
            >
              Đăng nhập Flumii
            </Button>
          </>
        )}
        {signIn?.status === "unreachable" && (
          <>
            <p>Không kết nối được với Flumii. Hãy kiểm tra mạng rồi thử lại.</p>
            <Button
              variant="outline"
              onClick={() => {
                setSignIn(null);
                check();
              }}
            >
              Thử lại
            </Button>
          </>
        )}
      </div>
      <Button
        variant="outline"
        onClick={() => {
          openWordLists();
          window.close();
        }}
      >
        <NotebookText aria-hidden />
        Mở Sổ tay từ vựng
      </Button>
    </main>
  );
}

/** Looks up the word or phrase the Learner types, with what the card beside a text shows under it. */
function LookUpField() {
  const id = useId();
  /** What was asked for last, told apart from the same text asked for before. */
  const [asked, setAsked] = useState<{ text: string; key: number } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const found = useRef<HTMLElement>(null);

  function lookUp(written: string) {
    const text = textToLookUp(written) ?? written.trim();
    if (text) setAsked((last) => ({ text, key: (last?.key ?? 0) + 1 }));
  }

  // Opened for a text chosen where no card can be shown.
  useEffect(() => {
    void textForPopup.getValue().then((text) => {
      if (!text) return;
      void textForPopup.removeValue();
      field.current!.value = text;
      lookUp(text);
    });
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    lookUp(field.current!.value);
  }

  return (
    <div className="flex flex-col gap-4">
      <form role="search" onSubmit={submit} className="flex flex-col gap-2">
        <Label htmlFor={id}>Tra từ hay cụm từ tiếng Anh</Label>
        <div className="flex gap-2">
          <Input
            id={id}
            ref={field}
            className="text-sm"
            lang="en"
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
          <Button type="submit">Tra</Button>
        </div>
      </form>
      {asked && (
        <section
          ref={found}
          tabIndex={-1}
          aria-labelledby={`${id}-found`}
          className="rounded-xl border bg-popover p-3 text-popover-foreground outline-none"
        >
          <WordLookUp
            key={asked.key}
            chosen={{ text: asked.text, before: null, sentence: null }}
            titleId={`${id}-found`}
            container={found}
          />
        </section>
      )}
    </div>
  );
}

/** Why the button never shows on the page of the tab. */
const WITHOUT_BUTTON = {
  flumii: "Nút không hiện trên Flumii, vì ở đây đã có Từ điển.",
  pdf: "Nút không hiện được trong tệp PDF. Bạn gõ từ vào ô ở trên để tra.",
  "not-run":
    "Tiện ích không chạy được ở trang này, chẳng hạn trang của trình duyệt. Nếu đây là trang web mở từ trước khi cài tiện ích, hãy tải lại trang.",
};

/** Turns the button on and off for the site of the tab, or says why it cannot be. */
function SiteSwitch() {
  /** Undefined until the page answered, null where the Extension does not run. */
  const [site, setSite] = useState<Site | null | undefined>(undefined);
  /** Null until read from the browser. */
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    void currentSite().then(async (current) => {
      if (current && !current.without) setOn(await buttonShowsOn(current.host).getValue());
      setSite(current);
    });
  }, []);

  if (site === undefined) return <Setting label="Hiện nút Flumii ở trang này" hint="Đang xem trang…" on={null} />;
  if (site === null || site.without) {
    return (
      <Setting
        label="Hiện nút Flumii ở trang này"
        hint={WITHOUT_BUTTON[site?.without ?? "not-run"]}
        on={false}
      />
    );
  }
  return (
    <Setting
      label="Hiện nút Flumii ở trang này"
      hint={
        <>
          Áp dụng cho mọi trang của <span className="font-medium wrap-anywhere">{site.host}</span>. Khi tắt, bạn vẫn tra
          được bằng menu chuột phải.
        </>
      }
      on={on}
      onChange={(next) => {
        setOn(next);
        const shows = buttonShowsOn(site.host);
        // On is the default: a site turned back on leaves nothing behind.
        void (next ? shows.removeValue() : shows.setValue(false));
      }}
    />
  );
}

function DoubleClickSwitch() {
  /** Null until read from the browser. */
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    void doubleClickLooksUp.getValue().then(setOn);
  }, []);

  return (
    <Setting
      label="Nhấp đúp để tra ngay"
      hint="Từ bạn nhấp đúp được gửi về Flumii để tra. Khi tắt, nhấp đúp chỉ hiện nút Flumii."
      on={on}
      onChange={(next) => {
        setOn(next);
        void doubleClickLooksUp.setValue(next);
      }}
    />
  );
}

/** A switch with what it does; without `onChange` it cannot be used, and with `on` null it is not there yet. */
function Setting({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: ReactNode;
  on: boolean | null;
  onChange?: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      </div>
      {on !== null && (
        <Switch
          id={id}
          aria-describedby={`${id}-hint`}
          checked={on}
          disabled={!onChange}
          onCheckedChange={onChange}
        />
      )}
    </div>
  );
}
