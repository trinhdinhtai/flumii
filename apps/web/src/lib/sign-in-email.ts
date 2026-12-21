import { CONTACT_EMAIL } from "./contact";
import { SIGN_IN_EMAIL_MINUTES } from "./sign-in-request";

type SignInEmail = { subject: string; text: string; html: string };

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// Colours from DESIGN.md. Email clients ignore stylesheets and CSS
// variables, so every style is inline and the layout is tables.
const AMBER = "#906309";
const INK = "#1f3038";
const MUTED = "#55666e";
const FROST = "#f7f9fa";
const HAIRLINE = "#dde3e6";
const FONT = "'Be Vietnam Pro',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** The email that signs a Learner in: one button to the sign-in link. */
export function signInEmail(link: URL): SignInEmail {
  const href = escapeHtml(link.href);
  const logo = escapeHtml(new URL("/icon-192.png", link.origin).href);
  const preheader = `Liên kết đăng nhập của bạn, dùng được trong ${SIGN_IN_EMAIL_MINUTES} phút.`;
  const home = escapeHtml(link.origin);
  const homeLabel = escapeHtml(link.host);
  const about =
    "Flumii giúp bạn nhớ lâu từ vựng tiếng Anh bằng lặp lại ngắt quãng: học từ mới theo chủ đề, rồi ôn vài phút mỗi ngày.";
  const notYou = "Nếu bạn không yêu cầu, hãy bỏ qua email này.";
  const support = escapeHtml(`mailto:${CONTACT_EMAIL}`);

  const text = `Đăng nhập Flumii

Bấm vào liên kết dưới đây để đăng nhập Flumii:
${link.href}

Liên kết dùng được trong ${SIGN_IN_EMAIL_MINUTES} phút và chỉ một lần.

${notYou}
Cần hỗ trợ? Liên hệ ${CONTACT_EMAIL}.

${about}
${link.origin}`;

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Đăng nhập Flumii</title>
</head>
<body style="margin:0;padding:0;background-color:${FROST};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${FROST};">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
<tr><td align="center" style="padding:0 0 24px 0;">
<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>
<td style="vertical-align:middle;"><img src="${logo}" width="32" height="32" alt="" style="display:block;border:0;border-radius:8px;"></td>
<td style="vertical-align:middle;padding-left:10px;font-family:${FONT};font-size:18px;font-weight:600;letter-spacing:-0.02em;color:${INK};">Flumii</td>
</tr></table>
</td></tr>
<tr><td align="center" style="background-color:#ffffff;border:1px solid ${HAIRLINE};border-radius:14px;padding:32px;text-align:center;">
<h1 style="margin:0 0 12px 0;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-0.02em;color:${INK};">Đăng nhập vào Flumii</h1>
<p style="margin:0 0 24px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${INK};">Bấm nút dưới đây để đăng nhập. Liên kết dùng được trong <strong>${SIGN_IN_EMAIL_MINUTES} phút</strong> và chỉ một lần.</p>
<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>
<td style="border-radius:10px;background-color:${AMBER};"><a href="${href}" target="_blank" style="display:inline-block;padding:12px 28px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:10px;">Đăng nhập Flumii</a></td>
</tr></table>
<p style="margin:24px 0 0 0;font-family:${FONT};font-size:13px;line-height:1.6;color:${MUTED};">${notYou}</p>
<p style="margin:4px 0 0 0;font-family:${FONT};font-size:13px;line-height:1.6;color:${MUTED};">Cần hỗ trợ? Liên hệ <a href="${support}" style="color:${AMBER};text-decoration:underline;">Hỗ trợ Flumii</a>.</p>
<hr style="margin:24px 0;border:0;border-top:1px solid ${HAIRLINE};">
<p style="text-align:left;margin:0 0 4px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">${about}</p>
<p style="text-align:left;margin:0;font-family:${FONT};font-size:12px;line-height:1.6;"><a href="${home}" target="_blank" style="color:${MUTED};text-decoration:underline;">${homeLabel}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: "Liên kết đăng nhập Flumii", text, html };
}
