import { describe, expect, it } from "vitest";
import { markTerm } from "./example-term";

/** The example with the parts markTerm finds put in [brackets]. */
function marked(example: string, term: string) {
  return markTerm(example, term)
    .map((part) => (part.term ? `[${part.text}]` : part.text))
    .join("");
}

describe("the Word in its example", () => {
  it("is found whatever its case", () => {
    expect(marked("I want a glass of water, please.", "want")).toBe(
      "I [want] a glass of water, please.",
    );
    expect(marked("Want some tea?", "want")).toBe("[Want] some tea?");
  });

  it("is found in its regular inflected forms", () => {
    expect(marked("She wants to leave.", "want")).toBe("She [wants] to leave.");
    expect(marked("He wanted it.", "want")).toBe("He [wanted] it.");
    expect(marked("I am watching TV.", "watch")).toBe("I am [watching] TV.");
    expect(marked("She watches birds.", "watch")).toBe("She [watches] birds.");
    expect(marked("We are making tea.", "make")).toBe("We are [making] tea.");
    expect(marked("They moved away.", "move")).toBe("They [moved] away.");
    expect(marked("She studies hard.", "study")).toBe("She [studies] hard.");
    expect(marked("He studied law.", "study")).toBe("He [studied] law.");
    expect(marked("The bus stopped.", "stop")).toBe("The bus [stopped].");
    expect(marked("Stop running!", "run")).toBe("Stop [running]!");
    expect(marked("The plant is dying.", "die")).toBe("The plant is [dying].");
    expect(marked("He goes home.", "go")).toBe("He [goes] home.");
  });

  it("is not found in a word that only begins like it", () => {
    expect(marked("Go to bed.", "be")).toBe("Go to bed.");
    expect(marked("It is a cat.", "I")).toBe("It is a cat.");
    expect(marked("The cart is full.", "car")).toBe("The cart is full.");
  });

  it("is found as a phrase, its first or last word inflected", () => {
    expect(marked("We looked up the word.", "look up")).toBe("We [looked up] the word.");
    expect(marked("Two ice creams, please.", "ice cream")).toBe("Two [ice creams], please.");
    expect(marked("I have to go.", "have to")).toBe("I [have to] go.");
  });

  it("is not found inside another word", () => {
    expect(marked("The cart is full.", "car")).toBe("The cart is full.");
  });
});
