import { RESERVED_SLUGS } from "@flumii/core/content-text";

/** Where the Visitor's versions of pages are, which the proxy shows under the Learner's addresses. */
const VISITOR_ROOT = "/khach";

/**
 * The page that shows a Visitor what is at `pathname`, or null when it is
 * for Learners only, as everything is unless named here. Open are the
 * grammar path and its Grammar Lessons, not the ways of doing exercises
 * below or beside them (ADR 0019).
 */
export function visitorPage(pathname: string): string | null {
  const [, section, slug, ...rest] = pathname.split("/");
  if (section !== "ngu-phap" || rest.length > 0) return null;
  if (slug !== undefined && (slug === "" || RESERVED_SLUGS.has(slug))) return null;
  return VISITOR_ROOT + pathname;
}

/**
 * The address of the page that `pathname` is the Visitor's version of, so
 * nobody stays at an address that is only for the proxy; `/` when it is of
 * none. Null when `pathname` is not such an address.
 */
export function publicAddress(pathname: string): string | null {
  if (pathname !== VISITOR_ROOT && !pathname.startsWith(`${VISITOR_ROOT}/`)) return null;
  const address = pathname.slice(VISITOR_ROOT.length);
  return visitorPage(address) ? address : "/";
}
