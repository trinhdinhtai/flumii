import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";

// The same page shows at / to a Visitor, and that is its address.
export const metadata: Metadata = { alternates: { canonical: "/" } };

const features = [
  {
    title: "Từ vựng cho công việc",
    body: "Các bộ từ theo chủ đề: email, họp hành, làm việc với khách hàng, IT. Giải thích bằng tiếng Việt, kèm phiên âm, ví dụ và phát âm.",
  },
  {
    title: "Ôn đúng lúc sắp quên",
    body: "Lịch ôn lặp lại ngắt quãng tự xếp cho từng thẻ. Bạn chỉ cần mở Flumii mỗi ngày và làm phần ôn tập hôm nay.",
  },
  {
    title: "Lưu từ gặp ở chỗ làm",
    body: "Gặp từ mới trong email hay cuộc họp? Thêm vào bộ từ của riêng bạn để nó vào lịch ôn.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Brand />
        <Link href="/dang-nhap" className={buttonVariants({ variant: "ghost" })}>
          Đăng nhập
        </Link>
      </header>

      <section className="flex flex-col items-start gap-6 py-20 sm:py-28">
        <h1 className="max-w-2xl text-4xl font-medium tracking-[-0.04em] text-balance sm:text-5xl">
          Học từ vựng tiếng Anh cho công việc, mỗi ngày vài phút.
        </h1>
        <p className="max-w-xl text-lg text-pretty text-muted-foreground">
          Flumii giúp người đi làm ở trình độ A2–B1 nhớ lâu từ vựng tiếng Anh
          công việc, nhờ lịch ôn tự điều chỉnh theo trí nhớ của bạn.
        </p>
        <Link href="/dang-nhap" className={buttonVariants({ size: "lg" })}>
          Bắt đầu học miễn phí
        </Link>
      </section>

      <section className="grid gap-8 border-t py-12 sm:grid-cols-3">
        {features.map((feature) => (
          <div key={feature.title} className="flex flex-col gap-2">
            <h2 className="font-medium">{feature.title}</h2>
            <p className="text-sm text-muted-foreground">{feature.body}</p>
          </div>
        ))}
      </section>

      <footer className="mt-auto border-t pt-6 text-sm text-muted-foreground">
        <Link href="/chinh-sach-quyen-rieng-tu" className="hover:text-foreground">
          Chính sách quyền riêng tư
        </Link>
      </footer>
    </main>
  );
}
