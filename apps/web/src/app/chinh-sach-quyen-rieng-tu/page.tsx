import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư · Flumii",
  alternates: { canonical: "/chinh-sach-quyen-rieng-tu" },
};

const sections = [
  {
    title: "Thông tin chúng tôi thu thập",
    items: [
      "Khi bạn đăng nhập bằng Google: tên, địa chỉ email và ảnh đại diện trong tài khoản Google của bạn. Flumii không đọc danh bạ, email hay bất kỳ dữ liệu nào khác trong tài khoản Google.",
      "Khi bạn đăng nhập bằng email: địa chỉ email bạn nhập.",
      "Quá trình học: các thẻ bạn đã học, kết quả mỗi lần ôn, từ bạn tự thêm, danh sách từ, bản dịch bạn gõ khi luyện dịch và các cài đặt như giọng phát âm và múi giờ.",
      "Lượt xem trang: trang được mở, trang web dẫn bạn tới Flumii, khu vực (quốc gia, thành phố), loại thiết bị, hệ điều hành và trình duyệt. Số liệu này không gắn với tài khoản của bạn. Mã trong liên kết đăng nhập và những gì bạn gõ vào ô tìm kiếm được bỏ khỏi địa chỉ trang trước khi gửi đi.",
    ],
  },
  {
    title: "Tiện ích Flumii trên trình duyệt",
    items: [
      "Tiện ích cho Chrome và Edge chỉ gửi chữ trên trang web về Flumii khi bạn chủ động tra hoặc lưu: bấm nút Flumii cạnh chữ vừa bôi đen, nhấp đúp vào một từ, chọn tra trong menu chuột phải, hoặc gõ từ vào ô tra trên thanh công cụ rồi bấm tra. Kéo để bôi đen thì chưa gửi gì. Bạn tắt được việc nhấp đúp để tra ngay ở khung trên thanh công cụ.",
      "Khi bạn tự viết một từ, câu chứa từ đó được điền sẵn vào ô ví dụ ngay trên máy của bạn. Câu này chỉ được gửi về Flumii khi bạn bấm “Lưu từ”, và bạn sửa hoặc xoá được trước khi lưu. Khi bạn nhờ AI soạn, tiện ích chỉ gửi từ cần soạn.",
      "Tiện ích không gửi địa chỉ trang bạn đang xem và không đọc lịch sử duyệt web. Tên những trang bạn đã tắt nút Flumii chỉ lưu trong trình duyệt của bạn.",
      "Tiện ích dùng chung phiên đăng nhập Flumii trong trình duyệt: bạn đăng xuất Flumii thì tiện ích cũng đăng xuất.",
      "Flumii chỉ dùng dữ liệu nhận từ tiện ích để tra, soạn và lưu từ cho bạn, tuân theo Chính sách dữ liệu người dùng của Chrome Web Store, gồm cả các yêu cầu về Sử dụng hạn chế (Limited Use).",
    ],
  },
  {
    title: "Chúng tôi dùng thông tin để làm gì",
    items: [
      "Tạo và giữ tài khoản của bạn, cho bạn đăng nhập.",
      "Gửi liên kết đăng nhập tới email của bạn khi bạn yêu cầu.",
      "Xếp lịch ôn tập và hiện tiến độ học của bạn.",
      "Đếm lượt xem để biết trang nào hữu ích và người học tìm thấy Flumii từ đâu.",
      "Flumii không bán, không cho thuê dữ liệu của bạn, không dùng để quảng cáo và không gửi email quảng cáo.",
    ],
  },
  {
    title: "Nơi lưu và bên xử lý dữ liệu",
    items: [
      "Dữ liệu được lưu trong cơ sở dữ liệu Neon và ứng dụng chạy trên Vercel.",
      "Lượt xem trang được đếm bằng Vercel Web Analytics, không dùng cookie. Vercel nhận ra các lượt xem của cùng một người bằng một mã tạo từ yêu cầu của trình duyệt và bỏ mã đó sau 24 giờ.",
      "Email đăng nhập được gửi qua Brevo, chỉ kèm địa chỉ email của bạn.",
      "Khi bạn nhờ AI soạn một từ, Flumii gửi từ đó, kèm những loại từ đã có sẵn để AI khỏi soạn lại, tới Gemini của Google. Flumii không gửi tên, email hay thông tin tài khoản của bạn. Từ bạn tự thêm được gửi tới dịch vụ đọc văn bản của Google để tạo phát âm, và âm thanh được lưu trên Cloudflare. Khi bạn bấm nghe, trình duyệt tải âm thanh từ đó.",
      "Các bên này chỉ xử lý dữ liệu để Flumii hoạt động, không dùng cho mục đích riêng của họ.",
    ],
  },
  {
    title: "Cookie",
    items: [
      "Flumii dùng cookie để biết bạn đã đăng nhập, để việc đăng nhập diễn ra trọn vẹn và để nhớ vài lựa chọn hiển thị, như thu gọn thanh bên. Không có cookie quảng cáo hay theo dõi.",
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
          <p className="text-sm text-muted-foreground">Cập nhật ngày 30/12/2026</p>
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
