import type { Metadata } from "next";
import { OperatorShell } from "../../operator-shell";
import { WritingPromptForm } from "../writing-prompt-form";

export const metadata: Metadata = {
  title: "Thêm đề viết · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function NewWritingPromptPage() {
  return (
    <OperatorShell back={{ href: "/quan-ly/de-viet", label: "Đề viết" }}>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Thêm đề viết</h1>
        <p className="text-muted-foreground">Đề mới được lưu là bản nháp; đăng đề ở trang của nó.</p>
      </section>
      <WritingPromptForm />
    </OperatorShell>
  );
}
