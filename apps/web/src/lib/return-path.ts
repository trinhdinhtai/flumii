/** The query parameter on /dang-nhap naming the page to return to. */
export const RETURN_PARAM = "quay-lai";

/**
 * The page to go to after signing in: `value` when it is a path on this
 * site, else Trang chủ. Anything that could leave the site, such as
 * `//evil.example` or `https://…`, falls back to `/`.
 */
export function returnPath(value: string | string[] | null | undefined): string {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path || !path.startsWith("/")) return "/";
  if (path.startsWith("//") || path.startsWith("/\\")) return "/";
  return path;
}

/** The sign-in page, set to come back to `path` afterwards. */
export function signInPath(path: string): string {
  return path === "/"
    ? "/dang-nhap"
    : `/dang-nhap?${RETURN_PARAM}=${encodeURIComponent(path)}`;
}
