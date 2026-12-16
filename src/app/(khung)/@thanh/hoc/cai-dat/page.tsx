import { SETTINGS, PageBar, PageTrail } from "../../page-trail";

/** Cài đặt. */
export default function SettingsBar() {
  return (
    <PageBar>
      <PageTrail trail={[SETTINGS]} />
    </PageBar>
  );
}
