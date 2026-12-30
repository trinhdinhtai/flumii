/**
 * The address of a page view as it may be sent to Vercel Web Analytics:
 * nothing that signs someone in, that they typed, or that points to one
 * person. The parameters go as a whole, since they hold sign-in link tokens
 * and searches for friends by name; a Learner's id and a Word List's give way
 * to the name of the route.
 */
export function pageViewAddress(url: string): string {
  const { origin, pathname } = new URL(url);
  const path = pathname
    .replace(/^\/nguoi-hoc\/[^/]+/, "/nguoi-hoc/[id]")
    .replace(/^\/tu-vung\/so-tay\/[^/]+/, "/tu-vung/so-tay/[danh-sach]");
  return origin + path;
}
