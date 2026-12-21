import { PROGRESS, PageBar, PageTrail } from "../../page-trail";

/** Tiến độ. */
export default function ProgressBar() {
  return (
    <PageBar>
      <PageTrail trail={[PROGRESS]} />
    </PageBar>
  );
}
