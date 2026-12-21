import { FRIENDS, PageBar, PageTrail } from "../page-trail";

/** Bạn bè. */
export default function FriendsBar() {
  return (
    <PageBar>
      <PageTrail trail={[FRIENDS]} />
    </PageBar>
  );
}
