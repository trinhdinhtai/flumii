import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { requireLearner } from "@/server/session";
import { AccentSetting } from "./accent-setting";
import { SoundSetting } from "./sound-setting";
import { ThemeSetting } from "./theme-setting";

export const metadata: Metadata = { title: "Cài đặt · Flumii" };

const section =
  "flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between";

/** The Learner's own settings. */
export default function SettingsPage() {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">Cài đặt</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const { learner } = await requireLearner();
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="giong-doc" className={section}>
        <div className="flex flex-col gap-1">
          <h2 id="giong-doc" className="font-medium">
            Giọng đọc
          </h2>
          <p className="text-sm text-muted-foreground">
            Phiên âm và âm thanh trên thẻ từ khi học và ôn tập.
          </p>
        </div>
        <AccentSetting accent={learner.accent} />
      </section>
      <section aria-labelledby="am-thanh" className={section}>
        <div className="flex flex-col gap-1">
          <h2 id="am-thanh" className="font-medium">
            Âm thanh
          </h2>
          <p className="text-sm text-muted-foreground">
            Âm thanh trong toàn bộ ứng dụng: tiếng báo đúng, sai, xong bài và tự đọc từ khi thẻ hiện ra. Nút loa trên thẻ vẫn phát khi bấm. Chỉ áp dụng trên trình duyệt này.
          </p>
        </div>
        <SoundSetting />
      </section>
      <section aria-labelledby="giao-dien" className={section}>
        <div className="flex flex-col gap-1">
          <h2 id="giao-dien" className="font-medium">
            Giao diện
          </h2>
          <p className="text-sm text-muted-foreground">
            Sáng, tối hoặc theo chế độ của thiết bị. Chỉ áp dụng trên trình duyệt này.
          </p>
        </div>
        <ThemeSetting />
      </section>
    </div>
  );
}
