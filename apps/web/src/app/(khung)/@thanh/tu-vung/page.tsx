import { VOCABULARY, PageBar, PageTrail } from "../page-trail";

/** Từ vựng itself, the top of every trail below it. */
export default function VocabularyRootBar() {
  return (
    <PageBar>
      <PageTrail trail={[VOCABULARY]} />
    </PageBar>
  );
}
