import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { returnPath } from "@/lib/return-path";
import { parseSignInRequest, SIGN_IN_REQUEST_COOKIE } from "@/lib/sign-in-request";
import { auth } from "@/server/auth";
import { openSignInLink } from "@/server/sign-in-link";
import { ConfirmSignIn } from "./confirm-sign-in";
import { LINK_ERROR } from "../sign-in-errors";

export const metadata: Metadata = { title: "Đăng nhập · Flumii" };

type Props = PageProps<"/dang-nhap/xac-nhan">;

/** Where a sign-in email's link lands. */
export default function SignInLinkPage({ searchParams }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-12">
      <Link
        href="/"
        className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Brand />
      </Link>
      <Card className="w-full max-w-sm [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]">
        <CardContent>
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <SignInLink searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

/**
 * Signs in at once in the browser that asked for the email, and shows the
 * code anywhere else. A link whose code is no longer live, because it ran
 * out, was used, or a newer email replaced it, goes back to sign in.
 */
async function SignInLink({ searchParams }: { searchParams: Props["searchParams"] }) {
  const { t } = await searchParams;
  const token = Array.isArray(t) ? t[0] : t;
  const context = await auth.$context;
  const link = token ? await openSignInLink(context.secretConfig, token) : null;
  if (!link) redirect(`/dang-nhap?loi=${LINK_ERROR}`);

  const { otp } = await auth.api.getVerificationOTP({
    query: { email: link.email, type: "sign-in" },
  });
  if (otp !== link.otp) redirect(`/dang-nhap?loi=${LINK_ERROR}`);

  const request = parseSignInRequest((await cookies()).get(SIGN_IN_REQUEST_COOKIE)?.value);
  const sameBrowser = request?.email === link.email.toLowerCase();
  return (
    <ConfirmSignIn
      email={link.email}
      otp={link.otp}
      sameBrowser={sameBrowser}
      next={sameBrowser ? returnPath(request.next) : "/"}
    />
  );
}
