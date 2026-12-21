import { describe, expect, it } from "vitest";
import { r2ConfigFrom } from "./r2";

describe("r2ConfigFrom", () => {
  it("reads the R2 settings", () => {
    expect(
      r2ConfigFrom({ R2_ACCOUNT_ID: "a", R2_ACCESS_KEY_ID: "k", R2_SECRET_ACCESS_KEY: "s", R2_BUCKET: " b " }),
    ).toEqual({ accountId: "a", accessKeyId: "k", secretAccessKey: "s", bucket: "b" });
  });

  it("names the settings missing without showing any value", () => {
    const attempt = () => r2ConfigFrom({ R2_ACCOUNT_ID: "a", R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET: " " });
    expect(attempt).toThrow("Missing R2_ACCESS_KEY_ID, R2_BUCKET");
    expect(attempt).not.toThrow(/secret/);
  });
});
