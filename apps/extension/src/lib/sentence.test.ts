import { describe, expect, it } from "vitest";
import { sentenceAround, termToAdd } from "./sentence";

/** The sentence around what stands between | and | in `marked`. */
function around(marked: string) {
  const [before, chosen, after] = marked.split("|");
  return sentenceAround(before + chosen + after, before.length, before.length + chosen.length);
}

describe("sentenceAround", () => {
  it("is the whole sentence the text is in, on one line", () => {
    expect(around("It was late. She |gave up|  on\t it. Then she left.")).toBe("She gave up on it.");
    expect(around("|Snow| fell all night")).toBe("Snow fell all night");
    expect(around("“Did you |go|?” he asked. I did.")).toContain("Did you go?");
  });

  it("goes on past an abbreviation", () => {
    expect(around("We met Dr. Smith, who |gave up| smoking. Fine.")).toBe("We met Dr. Smith, who gave up smoking.");
    expect(around("It costs 3.5 dollars in the U.S. Army |shop|. Fine.")).toBe(
      "It costs 3.5 dollars in the U.S. Army shop.",
    );
  });

  it("stops where the page breaks the line", () => {
    expect(around("Home\nShe |gave up| on it\nRead more")).toBe("She gave up on it");
  });

  it("takes every sentence and line the text is of", () => {
    expect(around("One. She |left. He| stayed. Two.")).toBe("She left. He stayed.");
    expect(around("One\nShe |left\nHe| stayed\nTwo")).toBe("She left He stayed");
  });

  it("does not mind blanks and line breaks chosen with the text", () => {
    expect(around("|\n Snow \n|\nHome")).toBeNull();
    expect(around("She |left. |He stayed.")).toBe("She left.");
  });

  it("is null when nothing but the text is there, or far too much", () => {
    expect(around("News\n |Sport|. \nWeather")).toBeNull();
    expect(around(`${"word ".repeat(200)}|end|`)).toBeNull();
  });
});

describe("termToAdd", () => {
  it("is in lower case when only the start of a sentence gives it a capital", () => {
    expect(termToAdd("", "Snow", "snow")).toBe("snow");
    expect(termToAdd("It was late. ", "Gave up", "gave up")).toBe("gave up");
    expect(termToAdd("She said, “", "Snow", "snow")).toBe("snow");
  });

  it("keeps a capital the text has anywhere", () => {
    expect(termToAdd("We met ", "Tom", "tom")).toBe("Tom");
    expect(termToAdd("Ask Dr. ", "Smith", "smith")).toBe("Smith");
    expect(termToAdd("He moved to ", "New York", "new york")).toBe("New York");
    expect(termToAdd("", "NASA", "nasa")).toBe("NASA");
  });

  it("is only the part of the text to add", () => {
    expect(termToAdd("We saw ", "Tom’s", "tom")).toBe("Tom");
  });
});
