"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { forgetSignInRequest, SIGN_IN_EMAIL_MINUTES } from "@/lib/sign-in-request";
import { codeErrorMessage } from "../sign-in-errors";

type Props = {
  email: string;
  otp: string;
  /** Whether this is the browser that asked for the email. */
  sameBrowser: boolean;
  /** Where to go once signed in. */
  next: string;
};

type Status = { kind: "idle" } | { kind: "pending" } | { kind: "error"; message: string };

/**
 * In the browser that asked for the email, signs in straight away. In any
 * other, shows the code to type where the Learner started, and offers to
 * sign in here instead. The code works once, whichever way it is used.
 */
export function ConfirmSignIn({ email, otp, sameBrowser, next }: Props) {
  const [status, setStatus] = useState<Status>(
    sameBrowser ? { kind: "pending" } : { kind: "idle" },
  );
  const started = useRef(false);

  async function signInHere() {
    setStatus({ kind: "pending" });
    const message = await signInWithCode(email, otp, next);
    if (message) setStatus({ kind: "error", message });
  }

  useEffect(() => {
    // Once only: React runs effects twice in development, and the code
    // works only once.
    if (!sameBrowser || started.current) return;
    started.current = true;
    void signInWithCode(email, otp, next).then((message) => {
      if (message) setStatus({ kind: "error", message });
    });
  }, [sameBrowser, email, otp, next]);

  if (status.kind === "error") {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <p role="alert" className="text-destructive">
          {status.message}
        </p>
        <Link href="/dang-nhap" className={buttonVariants({ variant: "outline", className: "h-11" })}>
          Về trang đăng nhập
        </Link>
      </div>
    );
  }

  if (sameBrowser) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Đang đăng nhập…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Mã đăng nhập của bạn</h1>
        <p className="text-sm text-muted-foreground">
          Nhập mã này vào trang đăng nhập Flumii trên thiết bị bạn vừa dùng.
        </p>
      </div>
      <p
        className="pl-[0.3em] text-center font-mono text-4xl font-semibold tracking-[0.3em]"
        aria-label={`Mã đăng nhập: ${otp.split("").join(" ")}`}
      >
        {otp}
      </p>
      <p className="text-center text-xs text-muted-foreground">
        Mã hết hạn sau {SIGN_IN_EMAIL_MINUTES} phút và chỉ dùng được một lần.
      </p>
      <Button
        variant="outline"
        className="h-11"
        disabled={status.kind === "pending"}
        onClick={signInHere}
      >
        Đăng nhập trên thiết bị này
      </Button>
    </div>
  );
}

/**
 * Signs in with the code and goes on to `next`. Resolves to what went wrong
 * when the code is refused.
 */
async function signInWithCode(email: string, otp: string, next: string) {
  const { error } = await authClient.signIn.emailOtp({ email, otp });
  if (error) return codeErrorMessage(error);
  forgetSignInRequest();
  window.location.assign(next);
  return null;
}
