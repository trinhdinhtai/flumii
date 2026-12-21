import { FRIENDS, PageBar, PageTrail } from "../../page-trail";

/** Bạn bè › Lời mời. */
export default function FriendRequestsBar() {
  return (
    <PageBar>
      <PageTrail trail={[FRIENDS, { label: "Lời mời", href: "/ban-be/loi-moi" }]} />
    </PageBar>
  );
}
