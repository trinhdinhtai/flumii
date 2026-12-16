import { GRAMMAR, PageBar, PageTrail } from "../page-trail";

/** Ngữ pháp itself, the top of the trail below it. */
export default function GrammarRootBar() {
  return (
    <PageBar>
      <PageTrail trail={[GRAMMAR]} />
    </PageBar>
  );
}
