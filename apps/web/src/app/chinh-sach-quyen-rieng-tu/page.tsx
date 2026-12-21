import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư · Flumii" };

const sections = [
  {
    title: "Thông tin chúng tôi thu thập",
    items: [
      "Khi bạn đăng nhập bằng Google: tên, địa chỉ email và ảnh đại diện trong tài khoản Google của bạn. Flumii không đọc danh bạ, email hay bất kỳ dữ liệu nào khác trong tài khoản Google.",
      "Khi bạn đăng nhập bằng email: địa chỉ email bạn nhập.",
      "Quá trình học: các thẻ bạn đã học, kết quả mỗi lần ôn, từ bạn tự thêm, danh sách từ, bản dịch bạn gõ khi luyện dịch và các cài đặt như giọng phát âm và múi giờ.",
    ],
  },
  {
    title: "Chúng tôi dùng thông tin để làm gì",
    items: [
      "Tạo và giữ tài khoản của bạn, cho bạn đăng nhập.",
      "Gửi liên kết đăng nhập tới email của bạn khi bạn yêu cầu.",
      "Xếp lịch ôn tập và hiện tiến độ học của bạn.",
      "Flumii không bán, không cho thuê dữ liệu của bạn, không dùng để quảng cáo và không gửi email quảng cáo.",
    ],
  },
  {
    title: "Nơi lưu và bên xử lý dữ liệu",
    items: [
      "Dữ liệu được lưu trong cơ sở dữ liệu Neon và ứng dụng chạy trên Vercel.",
      "Email đăng nhập được gửi qua Brevo, chỉ kèm địa chỉ email của bạn.",
      "Các bên này chỉ xử lý dữ liệu để Flumii hoạt động, không dùng cho mục đích riêng của họ.",
    ],
  },
  {
    title: "Cookie",
    items: [
      "Flumii chỉ dùng một cookie phiên đăng nhập để biết bạn đã đăng nhập. Không có cookie quảng cáo hay theo dõi.",
      "Một vài cài đặt trên thiết bị, như bật hay tắt âm thanh, được lưu ngay trong trình duyệt của bạn.",
    ],
  },
  {
    title: "Quyền của bạn",
    items: [
      `Bạn có thể yêu cầu xem, sửa hoặc xoá toàn bộ dữ liệu của mình bằng cách gửi email tới ${CONTACT_EMAIL} từ địa chỉ email của tài khoản. Khi tài khoản bị xoá, toàn bộ tiến độ học đi kèm cũng bị xoá.`,
      "Bạn có thể gỡ quyền truy cập của Flumii vào tài khoản Google bất cứ lúc nào tại myaccount.google.com/permissions.",
    ],
  },
  {
    title: "Thay đổi chính sách",
    items: [
      "Khi chính sách này thay đổi, ngày cập nhật bên dưới sẽ đổi theo. Nếu thay đổi lớn về cách dùng dữ liệu, chúng tôi sẽ báo trong ứng dụng.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6 sm:px-6">
      <header>
        <Link href="/">
          <Brand />
        </Link>
      </header>

      <article className="flex flex-col gap-8 py-12">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-medium tracking-[-0.03em] text-balance">
            Chính sách quyền riêng tư
          </h1>
          <p className="text-sm text-muted-foreground">Cập nhật ngày 6/12/2026</p>
        </div>

        <p className="text-pretty">
          Flumii là ứng dụng học từ vựng tiếng Anh. Trang này cho biết Flumii
          thu thập thông tin gì của bạn, dùng để làm gì và bạn có những quyền
          gì với thông tin đó.
        </p>

        {sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-3">
            <h2 className="text-lg font-medium">{section.title}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-pretty text-muted-foreground">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <p className="text-pretty">
          Có câu hỏi? Gửi email tới{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </article>
    </main>
  );
}
