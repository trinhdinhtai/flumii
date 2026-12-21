import { WRITING, PageBar, PageTrail } from "../../page-trail";

/** Luyện viết. */
export default function WritingBar() {
  return (
    <PageBar>
      <PageTrail trail={[WRITING]} />
    </PageBar>
  );
}
