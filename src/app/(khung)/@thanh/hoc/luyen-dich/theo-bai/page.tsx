import { TRANSLATION, PageBar, PageTrail } from "../../../page-trail";

/** Luyện dịch theo bài. */
export default function TranslationBar() {
  return (
    <PageBar>
      <PageTrail trail={[TRANSLATION]} />
    </PageBar>
  );
}
