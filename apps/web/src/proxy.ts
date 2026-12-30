import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { RETURN_PARAM, returnPath, signInPath } from "@/lib/return-path";
import { publicAddress, visitorPage } from "@/lib/visitor-pages";
import { auth } from "@/server/auth";

/** The pages for signing in or up, which someone signed in skips for Trang chủ. */
const SIGNED_OUT_ONLY = new Set(["/gioi-thieu", "/dang-nhap"]);

/** Where a visitor's / shows the introduction, without the address changing. */
const INTRODUCTION = "/gioi-thieu";

// The app's pages only check that a session cookie is there; they verify
// the session against the database through requireLearner() or
// requireOperator(). The visitor pages, /, and the pages open to both
// Visitors and Learners verify it here instead, before anything renders, so
// someone signed in never sees a visitor's page flash, and an expired
// session still gets it rather than bouncing back to / or to sign in.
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

  // One address for both here too: a Visitor reads the same lesson in a frame of its own.
  // Only to read: what a Learner's page posts once their session expired is
  // for that page, which sends them to sign in; the Visitor's knows no actions.
  const reading = request.method === "GET" || request.method === "HEAD";
  const forVisitors = reading ? visitorPage(pathname) : null;
  if (forVisitors) {
    return (await signedIn())
      ? NextResponse.next()
      : NextResponse.rewrite(new URL(forVisitors + request.nextUrl.search, request.url));
  }

  // Rewriting does not come back through here, so this is someone who typed the address.
  const address = publicAddress(pathname);
  if (address) return NextResponse.redirect(new URL(address, request.url));

  if (SIGNED_OUT_ONLY.has(pathname)) {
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
  matcher: ["/", "/gioi-thieu", "/dang-nhap", "/hoc/:path*", "/tu-vung/:path*", "/luyen-nghe/:path*", "/ngu-phap/:path*", "/khach/:path*", "/quan-ly/:path*", "/nguoi-hoc/:path*"],
};
