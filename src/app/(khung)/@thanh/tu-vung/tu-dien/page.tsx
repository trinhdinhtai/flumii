import { DICTIONARY, VOCABULARY, PageBar, PageTrail } from "../../page-trail";

/** Từ vựng › Từ điển. */
export default function DictionaryBar() {
  return (
    <PageBar>
      <PageTrail trail={[VOCABULARY, DICTIONARY]} />
    </PageBar>
  );
}
