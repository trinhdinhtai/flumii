import { describe, expect, it } from "vitest";
import { signInEmail } from "./sign-in-email";

const link = new URL("https://flumii.test/dang-nhap/xac-nhan?t=a&b=<x>");

describe("signInEmail", () => {
  it("puts the link in both the button and the plain text", () => {
    const email = signInEmail(link);
    expect(email.text).toContain(link.href);
    expect(email.html).toContain(`href="https://flumii.test/dang-nhap/xac-nhan?t=a&amp;b=%3Cx%3E"`);
  });

  it("escapes the link in the HTML", () => {
    expect(signInEmail(link).html).not.toContain("t=a&b");
  });

  it("loads the logo from the link's own site", () => {
    expect(signInEmail(link).html).toContain(`src="https://flumii.test/icon-192.png"`);
  });
});
