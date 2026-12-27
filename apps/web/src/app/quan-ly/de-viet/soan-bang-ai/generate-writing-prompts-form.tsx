"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  MAX_WRITING_PROMPTS_PER_RUN,
  type WritingPromptBatchEstimate,
  type WritingPromptDraftResult,
} from "@flumii/core";
import { estimateWritingPromptsAction, generateWritingPromptsAction } from "../actions";
import { WRITING_LEVEL_ITEMS, WRITING_TOPIC_ITEMS, WRITING_TYPE_ITEMS } from "../labels";

const COUNT_ITEMS = Array.from({ length: MAX_WRITING_PROMPTS_PER_RUN }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} đề`,
}));

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 4,
});

/**
 * Picks what to draft, shows the estimate in a dialog to confirm, then asks
 * AI for the drafts and links to each.
 */
export function GenerateWritingPromptsForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [estimate, setEstimate] = useState<WritingPromptBatchEstimate | null>(null);
  const [run, setRun] = useState<WritingPromptDraftResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [estimating, startEstimate] = useTransition();
  const [generating, startGenerate] = useTransition();
  const busy = estimating || generating;

  function askEstimate(formData: FormData) {
    setError(null);
    setRun(null);
    startEstimate(async () => {
      const result = await estimateWritingPromptsAction(formData);
      if (result.error !== undefined) setError(result.error);
      else setEstimate(result.estimate);
    });
  }

  function generate() {
    const form = formRef.current;
    if (!form) return;
    const formData = new FormData(form);
    setEstimate(null);
    startGenerate(async () => {
      const result = await generateWritingPromptsAction(formData);
      if (result.error !== undefined) setError(result.error);
      else setRun(result.run);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={askEstimate} className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-4">
          <NamedSelect id="ai-writing-type" name="type" label="Dạng bài" placeholder="Chọn dạng bài" items={WRITING_TYPE_ITEMS} disabled={busy} />
          <NamedSelect id="ai-writing-level" name="level" label="Trình độ" placeholder="Chọn trình độ" items={WRITING_LEVEL_ITEMS} disabled={busy} />
          <NamedSelect id="ai-writing-topic" name="topic" label="Chủ đề" placeholder="Chọn chủ đề" items={WRITING_TOPIC_ITEMS} disabled={busy} />
          <NamedSelect id="ai-writing-count" name="count" label="Số đề" items={COUNT_ITEMS} defaultValue="3" disabled={busy} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ai-writing-idea">Ý tưởng (không bắt buộc)</Label>
          <Input
            id="ai-writing-idea"
            name="idea"
            maxLength={300}
            disabled={busy}
            placeholder="Ví dụ: xin nghỉ phép để đi du lịch cùng gia đình"
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={busy}>
            <Sparkles />
            Xem ước tính
          </Button>
          {generating && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              Đang soạn đề… có thể mất tới một phút, đừng đóng trang.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </form>

      <ResponsiveDialog alert
        open={estimate !== null}
        onOpenChange={(open) => {
          if (!open) setEstimate(null);
        }}
      >
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Soạn {estimate?.count} đề viết?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Mỗi đề gợi ý viết {estimate?.words.min}–{estimate?.words.max} từ. Chi phí AI ước tính khoảng{" "}
              {estimate ? usd.format(estimate.costUsd) : ""}. Đề soạn ra là bản nháp để bạn sửa và duyệt trước khi
              đăng.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button onClick={generate}>
              <Sparkles />
              Soạn đề
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {run && <RunResult run={run} />}
    </div>
  );
}

function RunResult({ run }: { run: WritingPromptDraftResult }) {
  return (
    <section aria-live="polite" className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-semibold">Đã tạo {run.created.length} đề nháp</h2>
      <ol className="list-decimal pl-5 text-sm">
        {run.created.map((id, index) => (
          <li key={id}>
            <Link href={`/quan-ly/de-viet/${id}`} className="underline-offset-4 hover:underline">
              Duyệt đề nháp {index + 1}
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">Chi phí AI thực tế: {usd.format(run.costUsd)}</p>
    </section>
  );
}

function NamedSelect({
  id,
  name,
  label,
  placeholder,
  items,
  defaultValue,
  disabled,
}: {
  id: string;
  name: string;
  label: string;
  placeholder?: string;
  items: { value: string; label: string }[];
  defaultValue?: string;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select name={name} items={items} defaultValue={defaultValue} disabled={disabled} required>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
