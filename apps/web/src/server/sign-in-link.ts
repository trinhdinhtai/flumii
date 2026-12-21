import "server-only";
import type { SecretConfig } from "better-auth/crypto";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";

/** What a sign-in email's link carries: whose code it is, and the code. */
export type SignInLink = { email: string; otp: string };

/**
 * The token for a sign-in email's link. It is the code itself, encrypted
 * with the auth secret, so the address shows neither the email nor the code.
 */
export async function sealSignInLink(key: string | SecretConfig, link: SignInLink) {
  return symmetricEncrypt({ key, data: JSON.stringify(link) });
}

/** The link's email and code, or null when the token was tampered with. */
export async function openSignInLink(
  key: string | SecretConfig,
  token: string,
): Promise<SignInLink | null> {
  try {
    const parsed: unknown = JSON.parse(await symmetricDecrypt({ key, data: token }));
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "email" in parsed &&
      "otp" in parsed &&
      typeof parsed.email === "string" &&
      typeof parsed.otp === "string"
    ) {
      return { email: parsed.email, otp: parsed.otp };
    }
  } catch {
    // Not one of ours.
  }
  return null;
}
