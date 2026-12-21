import "server-only";

type Email = { to: string; subject: string; html: string; text: string };

const DEFAULT_FROM = "Flumii <no-reply@flumii.test>";

/**
 * Sends through Brevo when BREVO_API_KEY is set, else through a local
 * Mailpit when MAILPIT_URL is set (see compose.yaml). With neither, in
 * development the email is printed to the server console.
 */
export async function sendEmail(email: Email) {
  const from = process.env.EMAIL_FROM || DEFAULT_FROM;

  if (process.env.BREVO_API_KEY) {
    return sendWithBrevo(process.env.BREVO_API_KEY, from, email);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("BREVO_API_KEY is not set");
  }
  if (process.env.MAILPIT_URL) {
    return sendWithMailpit(process.env.MAILPIT_URL, from, email);
  }
  console.info(`[email] to ${email.to}: ${email.subject}\n${email.text}`);
}

/** The name and address of "Name <address>", or just the address. */
function parseSender(from: string): { name?: string; email: string } {
  const match = /^(.*?)\s*<([^>]+)>$/.exec(from);
  return match ? { name: match[1] || undefined, email: match[2] } : { email: from };
}

async function sendWithBrevo(apiKey: string, from: string, email: Email) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: parseSender(from),
      to: [{ email: email.to }],
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
    }),
  });
  if (!response.ok) {
    throw new Error(`Brevo failed: ${response.status} ${await response.text()}`);
  }
}

async function sendWithMailpit(baseUrl: string, from: string, email: Email) {
  const sender = parseSender(from);
  const response = await fetch(new URL("/api/v1/send", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: { Name: sender.name, Email: sender.email },
      To: [{ Email: email.to }],
      Subject: email.subject,
      Text: email.text,
      HTML: email.html,
    }),
  });
  if (!response.ok) {
    throw new Error(`Mailpit failed: ${response.status} ${await response.text()}`);
  }
}
