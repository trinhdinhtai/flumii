import type { Metadata } from "next";
import { PageHeading, Panel } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { WRITING, here } from "../../trail";
import { WritingPromptForm } from "../writing-prompt-form";

export const metadata: Metadata = {
  title: "Thêm đề viết · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function NewWritingPromptPage() {
  return (
    <OperatorShell trail={[WRITING, here("Thêm đề viết")]}>
      <PageHeading
        title="Thêm đề viết"
        note="Đề mới được lưu là bản nháp; đăng đề ở trang của nó."
      />
      <Panel>
        <WritingPromptForm />
      </Panel>
    </OperatorShell>
  );
}
