import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import logoDark from "../../../../web/public/logo-flumii-dark.svg";
import logo from "../../../../web/public/logo-flumii.svg";
import { openSignIn, type SignIn } from "@/lib/flumii";
import { ask } from "@/lib/messages";
import { doubleClickLooksUp } from "@/lib/settings";

const UNREACHABLE: SignIn = { status: "unreachable" };

/** What the toolbar icon opens: whether the Learner is signed in to Flumii, and how words are looked up. */
export function Popup() {
  const [signIn, setSignIn] = useState<SignIn | null>(null);

  function check() {
    ask({ type: "sign-in" }).then(setSignIn, () => setSignIn(UNREACHABLE));
  }
  useEffect(check, []);

  return (
    <main className="flex w-80 flex-col gap-4 p-4 text-sm">
      <h1>
        <picture>
          <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
          <img src={logo} alt="Flumii" className="h-9" />
        </picture>
      </h1>
      <div role="status" className="flex min-h-18 flex-col items-start gap-3">
        {signIn === null && <p className="text-muted-foreground">Đang kiểm tra đăng nhập…</p>}
        {signIn?.status === "signed-in" && <p>Bạn đã đăng nhập Flumii.</p>}
        {signIn?.status === "signed-out" && (
          <>
            <p>Bạn chưa đăng nhập Flumii.</p>
            <Button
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
      <DoubleClickSwitch />
    </main>
  );
}

function DoubleClickSwitch() {
  const id = useId();
  /** Null until read from the browser. */
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    void doubleClickLooksUp.getValue().then(setOn);
  }, []);

  return (
    <div className="flex items-start justify-between gap-4 border-t pt-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>Nhấp đúp để tra ngay</Label>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          Từ bạn nhấp đúp được gửi về Flumii để tra. Khi tắt, nhấp đúp chỉ hiện nút Flumii.
        </p>
      </div>
      {on !== null && (
        <Switch
          id={id}
          aria-describedby={`${id}-hint`}
          checked={on}
          onCheckedChange={(next) => {
            setOn(next);
            void doubleClickLooksUp.setValue(next);
          }}
        />
      )}
    </div>
  );
}
