/** The `loi` value on /dang-nhap when a sign-in email's link no longer works. */
export const LINK_ERROR = "lien-ket";

/** The `loi` value on /dang-nhap when signing in with Google failed. */
export const GOOGLE_ERROR = "google";

/** What /dang-nhap says for each `loi` value it is sent back with. */
export const SIGN_IN_ERRORS: Record<string, string> = {
  [LINK_ERROR]:
    "Liên kết đăng nhập đã hết hạn hoặc đã được dùng. Hãy nhận liên kết mới.",
  [GOOGLE_ERROR]: "Không đăng nhập được bằng Google. Hãy thử lại.",
};

/** What to tell the Learner when a code is refused. */
export function codeErrorMessage(error: { code?: string; status?: number }): string {
  if (error.status === 429) return "Bạn thử quá nhiều lần. Hãy đợi một phút rồi thử lại.";
  switch (error.code) {
    case "INVALID_OTP":
      return "Mã không đúng hoặc đã được dùng. Hãy kiểm tra lại.";
    case "OTP_EXPIRED":
      return "Mã đã hết hạn. Hãy gửi lại email.";
    case "TOO_MANY_ATTEMPTS":
      return "Bạn đã nhập sai 3 lần nên mã không còn dùng được. Hãy gửi lại email.";
    default:
      return "Không đăng nhập được. Hãy thử lại.";
  }
}
