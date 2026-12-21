import { PageBar, PageTrail } from "../../page-trail";

/** Hồ sơ, of the Learner or of anyone else. */
export default function ProfileBar() {
  return (
    <PageBar>
      <PageTrail trail={[{ label: "Hồ sơ", href: "/nguoi-hoc" }]} />
    </PageBar>
  );
}
