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
  MAX_PASSAGES_PER_RUN,
  type PassageBatchEstimate,
  type PassageRun,
  type Topic,
} from "@flumii/core";
import {
  estimatePassagesAction,
  generatePassagesAction,
} from "../actions";
import { PassageDetailsFields } from "../passage-details-fields";

const COUNT_ITEMS = Array.from({ length: MAX_PASSAGES_PER_RUN }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} bài`,
}));

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 4,
});

/**
 * Picks what to generate, shows the estimate in a dialog to confirm, then
 * runs the generation and shows what it gave.
 */
export function GeneratePassagesForm({ topics }: { topics: Topic[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [estimate, setEstimate] = useState<PassageBatchEstimate | null>(null);
  const [run, setRun] = useState<PassageRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [estimating, startEstimate] = useTransition();
  const [generating, startGenerate] = useTransition();
  const busy = estimating || generating;

  function askEstimate(formData: FormData) {
    setError(null);
    setRun(null);
    startEstimate(async () => {
      const result = await estimatePassagesAction(formData);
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
      const result = await generatePassagesAction(formData);
      if (result.error !== undefined) setError(result.error);
      else setRun(result.run);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={askEstimate} className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <PassageDetailsFields topics={topics} disabled={busy} />
        <div className="flex flex-col gap-2 sm:max-w-[calc((100%-2rem)/3)]">
          <Label htmlFor="passage-count">Số bài</Label>
          <Select
            name="count"
            items={COUNT_ITEMS}
            defaultValue="3"
            disabled={busy}
            required
          >
            <SelectTrigger id="passage-count" className="w-full">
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
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={busy}>
            <Sparkles />
            Xem ước tính
          </Button>
          {generating && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              Đang sinh bài… có thể mất một đến hai phút, đừng đóng trang.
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
            <ResponsiveDialogTitle>Sinh {estimate?.count} bài đọc?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Dự kiến {estimate?.sentences.min}–{estimate?.sentences.max} câu.
              Chi phí AI ước tính khoảng{" "}
              {estimate ? usd.format(estimate.costUsd) : ""}. Bài sinh ra là
              bản nháp để bạn duyệt trước khi đăng.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button onClick={generate}>
              <Sparkles />
              Sinh bài
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {run && <RunResult run={run} />}
    </div>
  );
}

function RunResult({ run }: { run: PassageRun }) {
  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
    >
      <h2 className="font-semibold">
        {run.created.length > 0
          ? `Đã tạo ${run.created.length} bài nháp`
          : "Chưa tạo được bài nào"}
      </h2>
      {run.missing > 0 && (
        <p className="text-sm text-destructive">
          Thiếu {run.missing} bài vì AI lỗi hoặc viết chưa đạt. Bạn có thể chạy
          lại để bù số bài thiếu.
        </p>
      )}
      {run.created.length > 0 && (
        <ol className="list-decimal pl-5 text-sm">
          {run.created.map((id, index) => (
            <li key={id}>
              <Link
                href={`/quan-ly/bai-doc/${id}`}
                className="underline-offset-4 hover:underline"
              >
                Duyệt bài nháp {index + 1}
              </Link>
            </li>
          ))}
        </ol>
      )}
      <p className="text-sm text-muted-foreground">
        Chi phí AI thực tế: {usd.format(run.costUsd)}
      </p>
    </section>
  );
}
