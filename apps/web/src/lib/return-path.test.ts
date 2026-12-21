import { describe, expect, it } from "vitest";
import { returnPath, signInPath } from "./return-path";

describe("returnPath", () => {
  it("keeps a path on this site, with its query", () => {
    expect(returnPath("/tu-vung/ielts?trang=2")).toBe("/tu-vung/ielts?trang=2");
  });

  it("falls back to Trang chủ when there is none", () => {
    expect(returnPath(undefined)).toBe("/");
    expect(returnPath("")).toBe("/");
  });

  it("refuses anything that could leave the site", () => {
    expect(returnPath("https://evil.example")).toBe("/");
    expect(returnPath("//evil.example")).toBe("/");
    expect(returnPath("/\\evil.example")).toBe("/");
    expect(returnPath("javascript:alert(1)")).toBe("/");
  });

  it("takes the first of repeated values", () => {
    expect(returnPath(["/ban-be", "//evil.example"])).toBe("/ban-be");
  });
});

describe("signInPath", () => {
  it("names the page to come back to", () => {
    expect(signInPath("/tu-vung/so-tay")).toBe("/dang-nhap?quay-lai=%2Ftu-vung%2Fso-tay");
  });

  it("leaves Trang chủ out, where signing in lands anyway", () => {
    expect(signInPath("/")).toBe("/dang-nhap");
  });

  it("round-trips through returnPath", () => {
    const path = "/tu-vung/ielts?trang=2&sap-xep=moi";
    const query = new URL(signInPath(path), "https://flumii.test").searchParams;
    expect(returnPath(query.get("quay-lai"))).toBe(path);
  });
});
