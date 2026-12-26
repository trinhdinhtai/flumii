# Flumii

Ứng dụng học từ vựng tiếng Anh công việc bằng lặp lại ngắt quãng, dành cho người Việt đi làm. Thuật ngữ nghiệp vụ: xem `GLOSSARY.md`. Quyết định kiến trúc: `docs/adr/`.

Stack: Next.js (App Router), Tailwind + shadcn/ui, Drizzle + Postgres (Neon), Better Auth.

## Chạy ở máy

1. `pnpm install`
2. `docker compose up -d`: chạy Postgres (cổng 5432) và Mailpit (hộp thư ở http://localhost:8025).
3. Sao chép `apps/web/.env.example` thành `apps/web/.env` và điền:
   - `BETTER_AUTH_SECRET`: tạo bằng `openssl rand -base64 32`.
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: OAuth client trên Google Cloud, redirect URI `http://localhost:3000/api/auth/callback/google`. Chưa có thì vẫn đăng nhập được bằng magic link.
   - `DATABASE_URL` và `MAILPIT_URL` đã trỏ sẵn vào Docker. `BREVO_API_KEY` để trống khi dev: email magic link sẽ vào Mailpit.
4. `pnpm db:migrate` để tạo bảng, rồi `pnpm db:import-decks` để nạp Course và Curated Deck.
5. `pnpm dev` rồi mở http://localhost:3000.

## Extension (Tiện ích Flumii)

App ở `apps/extension` (WXT, React, Manifest V3), một bản cho cả Chrome và Edge trên máy tính. Extension dùng chung phiên đăng nhập Flumii (ADR 0017), nên cần Flumii chạy ở địa chỉ nó trỏ tới.

| Lệnh | Trỏ tới | Thư mục để nạp |
|---|---|---|
| `pnpm dev:extension` | `http://localhost:3000` | `apps/extension/.output/chrome-mv3-dev` |
| `pnpm build:extension` | `https://flumii.app` | `.output/extension/chrome-mv3` ở repo chính |

Đặt biến môi trường `FLUMII_ORIGIN` khi chạy một trong hai lệnh để trỏ tới địa chỉ khác, ví dụ `http://localhost:3012`. Extension chỉ xin quyền truy cập đúng địa chỉ đó; riêng bản dev có thêm vài quyền (`localhost`, `tabs`, `scripting`) mà WXT cần để tự tải lại.

`pnpm build:extension` luôn ghi vào thư mục ở repo chính, dù chạy từ worktree nào, và ghi đè bản trước. Nhờ vậy ID của Extension không đổi, và build xong chỉ cần bấm nút tải lại trên thẻ Flumii ở `chrome://extensions`. Khi đặt `FLUMII_ORIGIN`, bản build nằm ở `apps/extension/.output/chrome-mv3` của chính worktree đó để không đè lên bản đang dùng.

Nạp vào trình duyệt: mở `chrome://extensions` hoặc `edge://extensions`, bật Developer mode, chọn Load unpacked rồi chọn thư mục ở trên. Khi dev, sửa code thì Extension tự tải lại.

Để lưu được từ, thêm ID của Extension (ở trang vừa mở) vào `EXTENSION_IDS` trong `apps/web/.env` rồi chạy lại Flumii: các route ghi chỉ nhận request từ chính Flumii và từ những ID đó. Extension nạp từ thư mục khác thì có ID khác. Bản trên cửa hàng dùng ID do cửa hàng cấp: xem bước 4 dưới đây.

### Nộp lên cửa hàng

Chữ, ảnh, lý do cho từng quyền và phần khai báo dữ liệu có sẵn trong `docs/extension-store/`; `listing.md` ở đó ghi ô nào điền gì.

1. Deploy production trước, để https://flumii.app/chinh-sach-quyen-rieng-tu đã có mục về tiện ích.
2. Lần nộp sau phải có số phiên bản lớn hơn: tăng `version` trong `apps/extension/package.json`.
3. Chạy `pnpm zip:extension`. Gói `flumii-<phiên bản>-chrome.zip` nằm trong `.output/extension` ở repo chính, luôn trỏ tới `https://flumii.app` kể cả khi có đặt `FLUMII_ORIGIN`. Lệnh này cũng dựng lại `chrome-mv3` cạnh đó, như `pnpm build:extension`. Cả hai cửa hàng nhận cùng một gói.
4. **Chrome Web Store**: mở [Developer Dashboard](https://chrome.google.com/webstore/devconsole) (lần đầu cần đăng ký tài khoản và trả phí một lần), chọn Add new item rồi tải gói lên. Bản nháp đã có ID, gồm 32 chữ cái, hiện trên trang của tiện ích trong Dashboard. Đặt ID đó vào production ngay, trước khi nộp, vì người duyệt cũng cần lưu được từ:
   1. Trên Vercel, vào Settings → Environment Variables của project, thêm ID vào `EXTENSION_IDS` cho môi trường Production. Nhiều ID thì cách nhau bằng dấu phẩy; giữ lại các ID đang có.
   2. Redeploy bản production: biến môi trường mới chỉ có tác dụng từ lần deploy sau.
5. Điền các tab Store listing, Privacy và Test instructions theo `listing.md`. Ở Distribution chọn **Unlisted**, rồi bấm Submit for review.
6. **Edge Add-ons**: mở [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge), tạo extension mới, tải cùng gói đó lên và điền theo `listing.md`. Ở Availability chọn **Hidden**. Edge cấp ID khác Chrome. Tìm ID 32 chữ cái ở trang tổng quan của tiện ích trong Partner Center (không phải Product ID) và thêm vào `EXTENSION_IDS` như bước 4 trước khi nộp. Nếu ở đó chưa có ID thì ghi ở Notes for certification rằng việc lưu từ chỉ bật sau khi có ID; khi được duyệt, lấy ID ở phần cuối địa chỉ trang trên Edge Add-ons, hoặc ở `edge://extensions` sau khi cài, rồi thêm vào và redeploy.
7. Khi được duyệt, cài từ cửa hàng rồi thử tra, lưu, tự viết, soạn bằng AI và đăng xuất. Tra được mà lưu báo lỗi thì `EXTENSION_IDS` chưa có ID đó, hoặc chưa redeploy.

## Deploy (Vercel)

Database production là Neon, gắn vào project Vercel qua Storage, chỉ cho môi trường Production. Vercel build bằng `pnpm vercel-build`: với bản production, chạy `pnpm db:migrate` rồi `next build`, nên mỗi lần deploy production tự áp migration mới. Bản preview chỉ build, không có database. Migration đi qua kết nối direct `DATABASE_URL_UNPOOLED` nếu có.

Migration chạy trước khi build xong, nên một migration chỉ nên thêm (bảng, cột); xóa hay đổi tên thì để một lần deploy sau, khi code không còn dùng chỗ đó. `pnpm db:import-decks` không chạy khi deploy: chạy tay khi nội dung bộ từ đổi.

`pnpm db:convert-xp` quy đổi việc học trước khi có lá thành tổng lá của mỗi Learner. Chạy tay một lần với `DATABASE_URL` của production, ngay sau lần deploy production đầu tiên có lá (migration `0044_xp_entry` đã lên). Lá quy đổi chỉ vào tổng, không vào lá hôm nay hay lá tuần. Script chỉ tính việc học trước dòng lá đầu tiên của mỗi Learner, nên chạy muộn cũng không cộng hai lần, và chạy lại không đổi gì.

## Script

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm dev:extension`, `pnpm build:extension` | Chạy Extension khi dev, dựng bản production (xem Extension) |
| `pnpm zip:extension` | Dựng gói Extension để nộp lên Chrome Web Store và Edge Add-ons (xem Nộp lên cửa hàng) |
| `pnpm typecheck` | Kiểm tra kiểu |
| `pnpm lint` | ESLint |
| `pnpm test` | Test mọi package, gồm lõi nghiệp vụ (PGlite, không cần database) |
| `pnpm db:generate` | Sinh migration từ `packages/db/src/schema.ts` |
| `pnpm db:migrate` | Áp migration vào `DATABASE_URL_UNPOOLED`, không có thì vào `DATABASE_URL` |
| `pnpm db:import-decks` | Import Course từ `content/courses/`, Curated Deck từ `content/decks/` và Library Word từ `content/words/` vào `DATABASE_URL` |
| `pnpm db:convert-xp` | Quy đổi việc học trước khi có lá thành tổng lá cho mọi Learner trong `DATABASE_URL`; chạy một lần sau khi lá lên production (xem Deploy) |
| `pnpm dictation fetch\|build\|upload …` | Lấy một bài từ dailydictation.com thành bài nghe trong `content/dictation/`: tải dữ liệu và audio, tạo bản nháp để điền, dựng file bài, đưa audio lên R2 (xem `packages/dictation-source/README.md`) |
| `pnpm db:measure-dictation-audio` | Đo thời lượng audio của các câu trong bài nghe ở `DATABASE_URL` chưa có thời lượng; chạy sau khi import bài nghe |
| `pnpm db:set-operator <email> [--off]` | Bật (hoặc tắt với `--off`) cờ Operator cho tài khoản có email đó; tài khoản cần đăng nhập ít nhất một lần |

## Course và Curated Deck

Mỗi Course là một file JSON trong `content/courses/` (mẫu: `toeic.json`):

```json
{
  "slug": "toeic",
  "title": "TOEIC",
  "levelScale": "toeic"
}
```

`levelScale` là thang trình độ của Course, quyết định nhãn trình độ mà các Deck trong Course được dùng:

- `cefr`: `A1`, `A2`, `B1`, `B2`, `C1`, `C2`
- `ielts`: `1.0-2.5`, `3.0-3.5`, `4.0-5.0`, `5.5-6.5`, `7.0-8.0`, tức A1, A2, B1, B2, C1; từ B1 trở lên theo bảng đối chiếu IELTS với CEFR của Cambridge, IELTS không đo dưới B1 nên A1 và A2 lấy các band dưới 4.0
- `toeic`: `120-224`, `225-549`, `550-784`, `785-944`, `945-990`, tức A1, A2, B1, B2, C1 theo bảng đối chiếu TOEIC Listening & Reading với CEFR của ETS (mốc dưới là tổng điểm tối thiểu của mỗi bậc)

Mỗi Curated Deck là một file JSON `content/decks/<course>/<cấp CEFR>/<chủ đề>.json`, ví dụ `content/decks/toeic/a1/an-uong.json`. Script đọc mọi thư mục con, nên tên thư mục chỉ để dễ tìm; Deck thuộc Course và trình độ nào là do nội dung file. Deck nằm trong một Course (`course` là `slug` của Course, có trong `content/courses/` hoặc đã có trong database) với một nhãn trình độ `level` theo thang của Course đó:

```json
{
  "slug": "cong-so",
  "course": "toeic",
  "level": "550-784",
  "title": "Công sở",
  "description": "Từ vựng dùng hằng ngày ở văn phòng.",
  "words": [
    {
      "term": "agenda",
      "partOfSpeech": "n",
      "meaning": "chương trình họp",
      "ipaUk": "/əˈdʒendə/",
      "ipaUs": "/əˈdʒendə/",
      "example": "Let's go through the agenda before we start.",
      "exampleVi": "Chúng ta cùng xem qua chương trình họp trước khi bắt đầu nhé.",
      "definition": "a list of the things to be discussed at a meeting",
      "definitionVi": "danh sách những việc sẽ bàn trong cuộc họp"
    }
  ]
}
```

- `slug` của Course và Deck chỉ gồm chữ thường, số và dấu gạch ngang.
- `partOfSpeech` là một trong: `n`, `v`, `adj`, `adv`, `prep`, `conj`, `pron`, `art` (mạo từ), `det` (từ hạn định), `num` (số từ), `interj` (thán từ), `phrase`, `phrasal verb`. Mỗi nghĩa là một Word riêng ("book" n và v là hai Word).
- `ipaUk` và `ipaUs` là phiên âm IPA giọng Anh và giọng Mỹ; từ đọc giống nhau thì ghi giống nhau ở cả hai.
- `exampleVi` là bản dịch tiếng Việt của câu ví dụ `example`.
- `definition` và `definitionVi` là Definition tiếng Anh và tiếng Việt, không bắt buộc, mỗi trường tối đa 200 ký tự.
- Word nằm trong Word Library dùng chung (ADR 0003): Word có cùng từ (không phân biệt hoa thường, bỏ khoảng trắng thừa) và loại từ là một Word. Import dùng lại Library Word đã có, giữ nguyên nội dung của nó; trong một Deck không được lặp Word.
- Import chỉ tạo Course và Deck mới (ADR 0002); Deck mới ở trạng thái đã đăng. Course hay Deck có `slug` đã tồn tại thì bị bỏ qua và được liệt kê trong kết quả; muốn sửa thì sửa trong ứng dụng.
- File sai định dạng thì không import gì cả, script liệt kê từng lỗi kèm tên file và vị trí.

Library Word không nằm trong Deck nào (ví dụ mạo từ, đại từ: Learner chỉ tra thấy chúng trong Từ điển) thì để trong `content/words/<tên>.json`. File chỉ có `slug` và `words`, mỗi Word viết như trong file Deck và bắt buộc có Definition:

```json
{
  "slug": "function-words",
  "words": [
    {
      "term": "the",
      "partOfSpeech": "det",
      "meaning": "…",
      "ipaUk": "/ðə/",
      "ipaUs": "/ðə/",
      "example": "…",
      "exampleVi": "…",
      "definition": "…",
      "definitionVi": "…"
    }
  ]
}
```

`pnpm db:import-decks` nạp luôn các file này, cũng chỉ tạo Library Word chưa có.

## Cấu trúc

Repo là một pnpm workspace. Mọi lệnh trong bảng Script chạy từ thư mục gốc.

- `apps/web/`: ứng dụng Next.js.
  - `src/server/`: lớp mỏng phía server: kết nối database, Better Auth, gửi email, `requireLearner()`, và nối lõi với Gemini, R2, Google TTS.
  - `src/app/`: trang và route handler, chỉ xác thực Learner rồi gọi lõi.
  - `scripts/`: các lệnh `db:*` ở bảng Script.
- `packages/core/`: lõi nghiệp vụ (`@flumii/core`), không phụ thuộc Next.js. Nhận database và đồng hồ qua injection; mọi quy tắc nghiệp vụ nằm ở đây. Đây là seam kiểm thử duy nhất: test gọi `createTestCore()` để chạy lõi trên PGlite với migration thật và đồng hồ điều khiển được.
- `packages/db/`: schema Drizzle (`src/schema.ts`, bảng của Better Auth và bảng nghiệp vụ) và migration (`drizzle/`). Import bằng `@flumii/db/schema`.
- `content/`: nội dung Course, Curated Deck, bài nghe và ngữ pháp để import.
