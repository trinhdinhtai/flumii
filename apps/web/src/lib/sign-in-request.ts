/**
 * The browser that asked for a sign-in email keeps this cookie for as long
 * as the email's link lasts. Opening the link in the same browser then
 * signs in at once; any other browser is shown the code instead.
 */
export const SIGN_IN_REQUEST_COOKIE = "flumii-yeu-cau-dang-nhap";

/** How long a sign-in email's link and code last. */
export const SIGN_IN_EMAIL_MINUTES = 10;

/** The page a sign-in email's link opens. */
export const SIGN_IN_LINK_PATH = "/dang-nhap/xac-nhan";

/** What the sign-in request cookie remembers. */
export type SignInRequest = { email: string; next: string };

/** Sets the cookie, from the browser that asked for the email. */
export function rememberSignInRequest(request: SignInRequest) {
  const value = encodeURIComponent(
    JSON.stringify({ email: request.email.toLowerCase(), next: request.next }),
  );
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${SIGN_IN_REQUEST_COOKIE}=${value}; path=/dang-nhap; max-age=${SIGN_IN_EMAIL_MINUTES * 60}; samesite=lax${secure}`;
}

/** Clears the cookie once the browser has signed in. */
export function forgetSignInRequest() {
  document.cookie = `${SIGN_IN_REQUEST_COOKIE}=; path=/dang-nhap; max-age=0`;
}

/** The cookie's value, or null when it is missing or malformed. */
export function parseSignInRequest(value: string | undefined): SignInRequest | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value));
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "email" in parsed &&
      "next" in parsed &&
      typeof parsed.email === "string" &&
      typeof parsed.next === "string"
    ) {
      return { email: parsed.email, next: parsed.next };
    }
  } catch {
    // A cookie we cannot read is as good as none.
  }
  return null;
}

/** Remembers in this browser how the Learner last signed in. */
export const LAST_SIGN_IN_COOKIE = "flumii-dang-nhap-lan-truoc";

/** The ways to sign in, as the last-sign-in cookie names them. */
export type SignInMethod = "google" | "email-otp";

/** The method the cookie names, or null for none we offer. */
export function parseSignInMethod(value: string | undefined): SignInMethod | null {
  return value === "google" || value === "email-otp" ? value : null;
}
