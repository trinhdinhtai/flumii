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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MAX_DICTATION_LESSONS_PER_RUN,
  type DictationBatchEstimate,
  type DictationDraftResult,
} from "@flumii/core";
import { estimateLessonsAction, generateLessonsAction } from "../../actions";
import { LevelField } from "../../lesson-forms";

const COUNT_ITEMS = Array.from({ length: MAX_DICTATION_LESSONS_PER_RUN }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} bài`,
}));

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 4,
});

/**
 * Picks the level and number of Dictation Lessons, shows the estimate in a
 * dialog to confirm, then has AI draft them and shows what it gave.
 */
export function GenerateLessonsForm({
  collection,
}: {
  collection: { id: string; slug: string; name: string };
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [estimate, setEstimate] = useState<DictationBatchEstimate | null>(null);
  const [run, setRun] = useState<DictationDraftResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [estimating, startEstimate] = useTransition();
  const [generating, startGenerate] = useTransition();
  const busy = estimating || generating;

  function askEstimate(formData: FormData) {
    setError(null);
    setRun(null);
    startEstimate(async () => {
      const result = await estimateLessonsAction(formData);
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
      const result = await generateLessonsAction(formData);
      if (result.error !== undefined) setError(result.error);
      else setRun(result.run);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={askEstimate} className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <input type="hidden" name="collectionId" value={collection.id} />
        <div className="grid gap-4 sm:grid-cols-2 sm:max-w-md">
          <LevelField id="generate-level" disabled={busy} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="generate-count">Số bài</Label>
            <Select name="count" items={COUNT_ITEMS} defaultValue="3" disabled={busy} required>
              <SelectTrigger id="generate-count" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COUNT_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={busy}>
            <Sparkles />
            Xem ước tính
          </Button>
          {generating && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              Đang soạn bài… có thể mất một đến hai phút, đừng đóng trang.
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
            <ResponsiveDialogTitle>Soạn {estimate?.count} bài nghe?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Dự kiến {estimate?.lines.min}–{estimate?.lines.max} câu cho bộ “{collection.name}”. Chi phí AI
              ước tính khoảng {estimate ? usd.format(estimate.costUsd) : ""}. Bài soạn ra là bản nháp để bạn
              sửa, tạo audio và duyệt trước khi đăng.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button onClick={generate}>
              <Sparkles />
              Soạn bài
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {run && <RunResult run={run} collectionSlug={collection.slug} />}
    </div>
  );
}

function RunResult({ run, collectionSlug }: { run: DictationDraftResult; collectionSlug: string }) {
  return (
    <section aria-live="polite" className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-semibold">
        {run.created.length > 0 ? `Đã tạo ${run.created.length} bài nháp` : "Chưa tạo được bài nào"}
      </h2>
      {run.missing > 0 && (
        <p className="text-sm text-destructive">
          Thiếu {run.missing} bài vì AI lỗi hoặc soạn chưa đạt. Bạn có thể chạy lại để bù số bài thiếu.
        </p>
      )}
      {run.created.length > 0 && (
        <ol className="list-decimal pl-5 text-sm">
          {run.created.map((id, index) => (
            <li key={id}>
              <Link
                href={`/quan-ly/luyen-nghe/${collectionSlug}/${id}`}
                className="underline-offset-4 hover:underline"
              >
                Sửa bài nháp {index + 1}
              </Link>
            </li>
          ))}
        </ol>
      )}
      <p className="text-sm text-muted-foreground">Chi phí AI thực tế: {usd.format(run.costUsd)}</p>
    </section>
  );
}
