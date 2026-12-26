# 17. Extension dùng chung phiên đăng nhập và hiện thẻ trong khung riêng

- Trạng thái: Accepted
- Ngày: 2026-12-25

## Bối cảnh

Extension cho Learner tra và lưu từ trên trang web bất kỳ, nên nó chạy cạnh code của những trang Flumii không kiểm soát. Nó cần biết Learner là ai, và cần một chỗ hiện nghĩa cùng nút lưu ngay cạnh từ.

Về đăng nhập, có thể dùng chung phiên Flumii trong trình duyệt, hoặc cấp token riêng cho Extension. Về giao diện, có thể chèn thẳng thẻ vào trang, hoặc hiện trong một khung (iframe) của Extension.

## Quyết định

Extension dùng chung phiên đăng nhập Flumii. Mọi request tới Flumii đi từ service worker của Extension, không đi từ trang web. Thẻ tra từ nằm trong iframe của Extension. Phần chạy trong trang chỉ đọc chữ được bôi đen, hiện nút và đặt vị trí cho khung; khi Learner mở thẻ, nó đọc thêm câu chứa chữ đó để điền sẵn ô ví dụ (#420).

Chữ trên trang chỉ được gửi về Flumii khi Learner chủ động tra hay lưu: chữ bôi đen khi bấm nút hay chọn tra trong menu chuột phải (#422), từ vừa nhấp đúp, từ cần soạn khi nhờ AI (#421), câu quanh chữ đó khi lưu từ tự viết. Nhấp đúp vào một từ là chủ động tra, nên từ đó được gửi đi ngay mà không cần bấm nút; Learner tắt được việc này ở khung trên thanh công cụ, khi đó nhấp đúp chỉ hiện nút (#433). Kéo để bôi đen, chọn bằng bàn phím và nhấp ba lần không tự gửi gì. Chữ gõ vào ô tra ở khung trên thanh công cụ cũng chỉ được gửi khi Learner bấm tra (#422). Địa chỉ trang không được gửi.

Learner tắt được nút cho từng trang web ở khung đó (#422). Tên miền của trang đã tắt chỉ lưu trong trình duyệt. Khung hỏi tên miền từ phần chạy trong trang, nên Extension không xin quyền đọc địa chỉ các tab.

## Hệ quả

- Không có bảng token hay màn quản lý thiết bị; đăng xuất Flumii thì Extension cũng đăng xuất.
- Trang web không đọc được thẻ và không bấm Lưu thay Learner bằng code được. CSS của trang không làm hỏng thẻ.
- Sau khi nhấp đúp, thẻ chờ một chút mới mở và mới gửi từ đi, vì lần nhấp thứ ba nghĩa là Learner chọn cả đoạn. Khoảng chờ là 0,3 giây, ngắn hơn mức của hệ điều hành để thẻ không mở chậm, nên ai nhấp ba lần chậm hơn thế thì từ ở lần nhấp thứ hai vẫn được gửi. Thẻ mở theo cách này để focus lại cho trang, nên Ctrl+C vẫn chép được từ.
- Canh vị trí và kích thước khung phức tạp hơn chèn thẳng vào trang.
- Extension cần quyền truy cập trang Flumii để cookie được gửi kèm. Theo tài liệu Chrome, cách này không chạy khi người dùng chặn cookie bên thứ ba. Đã thử ngày 2026-12-25 (#416) trên Chromium 161 và Edge 159: cookie phiên (`SameSite=Lax`) vẫn được gửi kèm request từ service worker, cả khi chặn cookie bên thứ ba. Nếu sau này trình duyệt đổi điều này thì chuyển sang token riêng và thay quyết định này.
- Server Action không nhận request từ Extension, nên lưu từ, tạo danh sách, thêm từ và soạn bằng AI cần Route Handler. Các route này phải kiểm tra `Origin`, vì chúng dựa vào cookie. Request GET từ service worker không có `Origin`; request POST có `Origin` là `chrome-extension://<ID>`.
