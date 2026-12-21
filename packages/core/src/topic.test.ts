import { describe, expect, it } from "vitest";
import {
  BlankTopicNameError,
  DuplicateTopicError,
  NotOperatorError,
} from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Topic of translation practice", () => {
  it("starts with the shared Topics, by name", async () => {
    const { core } = await createTestCore({ now });

    const names = (await core.listTopics()).map((topic) => topic.name);

    expect(names).toEqual([
      "Bán hàng & Khách hàng",
      "Email & Giao tiếp",
      "Họp hành",
      "IT & Phần mềm",
      "Văn phòng",
    ]);
  });

  it("lets an Operator add a Topic to the shared list", async () => {
    const { core, operator } = await withOperator();

    await operator.createTopic("Tài chính & Kế toán");

    expect((await core.listTopics()).map((topic) => topic.name)).toContain(
      "Tài chính & Kế toán",
    );
  });

  it.each(["Họp hành", "  họp HÀNH  ", "Họp hành".normalize("NFD")])(
    "refuses a Topic named %j because the name is taken",
    async (name) => {
      const { core, operator } = await withOperator();

      await expect(operator.createTopic(name)).rejects.toThrow(
        DuplicateTopicError,
      );
      expect(await core.listTopics()).toHaveLength(5);
    },
  );

  it("gives a Learner no way to add a Topic", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    expect("createTopic" in core).toBe(false);
    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });

  it("refuses a Topic with a blank name", async () => {
    const { core, operator } = await withOperator();

    await expect(operator.createTopic("   ")).rejects.toThrow(BlankTopicNameError);
    expect(await core.listTopics()).toHaveLength(5);
  });
});

async function withOperator() {
  const test = await createTestCore({ now });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  return { ...test, operator: await test.core.asOperator(userId) };
}
