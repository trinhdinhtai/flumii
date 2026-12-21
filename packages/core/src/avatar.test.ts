import { describe, expect, it } from "vitest";
import { AvatarError, AvatarStoreMissingError, MAX_AVATAR_BYTES } from ".";
import { sniffAvatarType } from "./avatar";
import { createFakeAvatarStore, createTestCore } from "./testing";

/** The first bytes of each image Flumii takes, then `size` bytes in all. */
const webp = (size = 64) => image([..."RIFF"].map((c) => c.charCodeAt(0)), [0, 0, 0, 0], [..."WEBP"].map((c) => c.charCodeAt(0)), size);
const jpeg = (size = 64) => image([0xff, 0xd8, 0xff], [], [], size);
const png = (size = 64) => image([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [], [], size);

function image(a: number[], b: number[], c: number[], size: number) {
  const bytes = new Uint8Array(size);
  bytes.set([...a, ...b, ...c]);
  return bytes;
}

async function setup() {
  const { avatarStore, files } = createFakeAvatarStore();
  const test = await createTestCore({ now: new Date("2026-12-15T01:00:00Z"), avatarStore });
  const google = "https://lh3.googleusercontent.com/a/lan";
  const lan = await test.core.ensureLearner(await test.signUp("lan@example.com", "Lan", google));
  const minh = await test.core.ensureLearner(await test.signUp("minh@example.com", "Minh"));
  const imageOf = async (learnerId: string) => (await test.core.profile(minh.id, learnerId))!.image;
  return { test, files, lan, minh, google, imageOf };
}

describe("sniffAvatarType", () => {
  it("tells WebP, JPEG and PNG by their first bytes, and nothing else", () => {
    expect(sniffAvatarType(webp())).toBe("image/webp");
    expect(sniffAvatarType(jpeg())).toBe("image/jpeg");
    expect(sniffAvatarType(png())).toBe("image/png");
    expect(sniffAvatarType(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(sniffAvatarType(new Uint8Array([0xff]))).toBeNull();
  });
});

describe("Avatar", () => {
  it("shows the uploaded image on the Profile in place of Google's", async () => {
    const { test, files, lan, imageOf } = await setup();

    await test.core.setAvatar(lan.id, webp());

    const url = await imageOf(lan.id);
    expect(url).toMatch(new RegExp(`^https://avatars\\.test/avatars/${lan.id}/[0-9a-f-]+\\.webp$`));
    expect([...files.values()]).toEqual([{ image: webp(), contentType: "image/webp" }]);
  });

  it("keeps a new file for each upload and deletes the one before", async () => {
    const { test, files, lan, imageOf } = await setup();
    await test.core.setAvatar(lan.id, webp());
    const first = await imageOf(lan.id);

    await test.core.setAvatar(lan.id, jpeg());

    const second = await imageOf(lan.id);
    expect(second).not.toBe(first);
    expect(second).toMatch(/\.jpg$/);
    expect(files.size).toBe(1);
  });

  it("goes back to the initial when removed, Google's picture included", async () => {
    const { test, files, lan, minh, imageOf } = await setup();
    await test.core.removeAvatar(lan.id);
    expect(await imageOf(lan.id)).toBeNull();

    await test.core.setAvatar(minh.id, png());
    await test.core.removeAvatar(minh.id);

    expect(await imageOf(minh.id)).toBeNull();
    expect(files.size).toBe(0);
  });

  it("refuses what is empty, too large or not a WebP, JPEG or PNG image", async () => {
    const { test, files, lan, google, imageOf } = await setup();

    await expect(test.core.setAvatar(lan.id, new Uint8Array())).rejects.toThrow(AvatarError);
    await expect(test.core.setAvatar(lan.id, webp(MAX_AVATAR_BYTES + 1))).rejects.toThrow(AvatarError);
    await expect(
      test.core.setAvatar(lan.id, new TextEncoder().encode("<svg onload=alert(1)>")),
    ).rejects.toThrow(AvatarError);
    await test.core.setAvatar(lan.id, webp(MAX_AVATAR_BYTES));

    expect(files.size).toBe(1);
    expect(await imageOf(lan.id)).not.toBe(google);
  });

  it("cannot be uploaded where R2 is not set up", async () => {
    const test = await createTestCore({ now: new Date("2026-12-15T01:00:00Z") });
    const lan = await test.core.ensureLearner(await test.signUp("lan@example.com", "Lan"));

    expect(test.core.canUploadAvatar()).toBe(false);
    await expect(test.core.setAvatar(lan.id, webp())).rejects.toThrow(AvatarStoreMissingError);
  });
});
