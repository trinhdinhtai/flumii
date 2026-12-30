import { GRAMMAR, PageBar, PageTrail } from "../../page-trail";

/** Ngữ pháp › Ôn tập trộn. */
export default function MixedGrammarBar() {
  return (
    <PageBar>
      <PageTrail trail={[GRAMMAR, { label: "Ôn tập trộn", href: "/ngu-phap/on-tap-tron" }]} />
    </PageBar>
  );
}
