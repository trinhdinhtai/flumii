"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreateDialog } from "../create-dialog";
import { createGrammarLessonAction } from "./actions";
import { GrammarLevelField } from "./grammar-level-field";

/** Starts a draft Grammar Lesson from a title and a level, then opens it. */
export function CreateGrammarLessonForm() {
  return (
    <CreateDialog
      trigger="Soạn bài mới"
      title="Soạn bài ngữ pháp mới"
      description="Bài mới là bản nháp: người học chưa thấy cho đến khi bạn đăng."
      submit="Tạo bản nháp"
      action={createGrammarLessonAction}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-grammar-title">Tên bài</Label>
        <Input
          id="new-grammar-title"
          name="title"
          required
          maxLength={120}
          placeholder="Ví dụ: Thì hiện tại đơn"
        />
      </div>
      <GrammarLevelField id="new-grammar-level" />
    </CreateDialog>
  );
}
