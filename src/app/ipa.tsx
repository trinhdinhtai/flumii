import type { Accent } from "@/core";

/** The accents a Word is given in, as Learners read their names. */
export const ACCENTS: { accent: Accent; label: string }[] = [
  { accent: "uk", label: "Anh-Anh" },
  { accent: "us", label: "Anh-Mỹ" },
];

/** A Word's IPA in the accent the Learner chose in Cài đặt. */
export function Ipa({ word, accent }: { word: { ipaUk: string; ipaUs: string }; accent: Accent }) {
  return (
    <span lang="en" title={accent === "uk" ? "Giọng Anh-Anh" : "Giọng Anh-Mỹ"}>
      {accent === "uk" ? word.ipaUk : word.ipaUs}
    </span>
  );
}
