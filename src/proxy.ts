import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { RETURN_PARAM, returnPath, signInPath } from "@/lib/return-path";
import { auth } from "@/server/auth";

/** The pages for visitors, which someone signed in skips for Trang chủ. */
const VISITOR_PAGES = new Set(["/gioi-thieu", "/dang-nhap"]);

/** Where a visitor's / shows the introduction, without the address changing. */
const INTRODUCTION = "/gioi-thieu";

// The app's pages only check that a session cookie is there; they verify
// the session against the database through requireLearner() or
// requireOperator(). The visitor pages, and /, verify it here instead,
// before anything renders, so someone signed in never sees them flash, and
// an expired session still gets them rather than bouncing back to /.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasCookie = Boolean(getSessionCookie(request));
  const signedIn = async () =>
    hasCookie && Boolean(await auth.api.getSession({ headers: request.headers }));

  // One address for both: Trang chủ when signed in, the introduction when not.
  if (pathname === "/") {
    return (await signedIn())
      ? NextResponse.next()
      : NextResponse.rewrite(new URL(INTRODUCTION, request.url));
  }

  if (VISITOR_PAGES.has(pathname)) {
    // Someone already signed in goes where signing in would have taken them.
    const next = returnPath(request.nextUrl.searchParams.get(RETURN_PARAM));
    return (await signedIn())
      ? NextResponse.redirect(new URL(next, request.url))
      : NextResponse.next();
  }

  if (!hasCookie) {
    const signIn = signInPath(pathname + request.nextUrl.search);
    return NextResponse.redirect(new URL(signIn, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/gioi-thieu", "/dang-nhap", "/hoc/:path*", "/tu-vung/:path*", "/luyen-chinh-ta/:path*", "/ngu-phap/:path*", "/quan-ly/:path*", "/nguoi-hoc/:path*"],
};
