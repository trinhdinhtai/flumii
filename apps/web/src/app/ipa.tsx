import type { Accent } from "@flumii/core";

/**
 * The accents a Word is given in, as Learners read their names, and `short`
 * as dictionaries mark them, for where there is little room.
 */
export const ACCENTS: { accent: Accent; label: string; short: string }[] = [
  { accent: "uk", label: "Anh-Anh", short: "UK" },
  { accent: "us", label: "Anh-Mỹ", short: "US" },
];

/** A Word's IPA in the accent the Learner chose in Cài đặt. */
export function Ipa({ word, accent }: { word: { ipaUk: string; ipaUs: string }; accent: Accent }) {
  return (
    <span lang="en" title={accent === "uk" ? "Giọng Anh-Anh" : "Giọng Anh-Mỹ"}>
      {accent === "uk" ? word.ipaUk : word.ipaUs}
    </span>
  );
}
