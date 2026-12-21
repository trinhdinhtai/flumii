import { MY_LISTS, VOCABULARY, PageBar, PageTrail } from "../../page-trail";

/** Từ vựng › Sổ tay từ vựng. */
export default function MyListsBar() {
  return (
    <PageBar>
      <PageTrail trail={[VOCABULARY, MY_LISTS]} />
    </PageBar>
  );
}
