# Nội dung trang cửa hàng của Tiện ích Flumii

Dùng cho cả Chrome Web Store và Microsoft Edge Add-ons. Các bước nộp nằm trong README, mục "Nộp lên cửa hàng". Khi đổi cách Extension gửi dữ liệu hay xin quyền, sửa file này, trang `/chinh-sach-quyen-rieng-tu` và ADR 0017 trong cùng thay đổi: cửa hàng yêu cầu phần khai báo khớp với chính sách.

## Thông tin chung

| Ô | Nội dung |
|---|---|
| Tên | Flumii (lấy từ manifest) |
| Mô tả ngắn | Tra và lưu từ tiếng Anh vào Sổ tay từ vựng Flumii từ trang web bất kỳ. (lấy từ manifest) |
| Ngôn ngữ | Tiếng Việt |
| Danh mục | Giáo dục (Education) |
| Trang chủ | https://flumii.app |
| Chính sách quyền riêng tư | https://flumii.app/chinh-sach-quyen-rieng-tu |
| Nội dung người lớn | Không |
| Hiển thị | Không công khai: Unlisted ở Chrome, Hidden ở Edge |

## Mô tả

```text
Tra nghĩa từ và cụm từ tiếng Anh ngay trên trang web bạn đang đọc, rồi lưu vào Sổ tay từ vựng Flumii.

CÁCH DÙNG
• Bôi đen một từ hay cụm từ ngắn rồi bấm nút Flumii hiện bên cạnh, hoặc nhấp đúp vào một từ để tra ngay.
• Chọn chữ rồi bấm chuột phải để tra từ menu.
• Bấm biểu tượng Flumii trên thanh công cụ và gõ từ cần tra. Cách này dùng được cả khi bạn đọc PDF.

BẠN XEM VÀ LÀM ĐƯỢC GÌ
• Xem phiên âm, loại từ, trình độ, nghĩa tiếng Việt và định nghĩa; nghe phát âm giọng Anh hoặc Mỹ.
• Tra dạng biến đổi thì ra từ gốc: went ra go, broke new ground ra break new ground.
• Lưu từ vào danh sách bạn chọn, hoặc tạo danh sách mới ngay tại chỗ.
• Khi thư viện chưa có từ, bạn nhờ AI soạn hoặc tự viết, xem và sửa lại trước khi lưu.

Bạn cần có tài khoản Flumii (miễn phí). Đã đăng nhập Flumii trong trình duyệt thì tiện ích dùng được ngay.

VÌ SAO TRÌNH DUYỆT CẢNH BÁO TIỆN ÍCH ĐỌC ĐƯỢC DỮ LIỆU TRÊN MỌI TRANG WEB?
Nút Flumii phải hiện được cạnh chữ bạn chọn ở bất kỳ trang nào, nên tiện ích cần chạy trên mọi trang. Trình duyệt dùng chung một lời cảnh báo cho mọi tiện ích như vậy. Flumii dùng quyền này như sau:
• Chỉ gửi chữ về Flumii khi bạn chủ động tra hoặc lưu. Kéo để bôi đen thì chưa gửi gì.
• Khi bạn tự viết một từ, câu chứa từ đó được điền sẵn làm ví dụ. Câu chỉ được gửi khi bạn bấm “Lưu từ”, và bạn sửa hoặc xoá được trước đó.
• Không gửi địa chỉ trang bạn đang xem và không đọc lịch sử duyệt web.
• Bạn tắt được nút Flumii ở từng trang web, và tắt được việc nhấp đúp để tra ngay.

Chính sách quyền riêng tư: https://flumii.app/chinh-sach-quyen-rieng-tu
```

## Hình ảnh

| File | Dùng cho |
|---|---|
| `icon-128.png` | Biểu tượng trên Chrome Web Store |
| `icon-300.png` | Logo trên Edge Add-ons |
| `screenshot-1-look-up.png` … `screenshot-4-toolbar.png` | Ảnh chụp 1280×800, tải lên theo thứ tự |
| `promo-440x280.png` | Ảnh quảng bá nhỏ, không bắt buộc |

Bài báo trong ảnh do Flumii tự viết, nên không vướng bản quyền.

## Quyền riêng tư

Người duyệt đọc các ô này nên phần để dán viết bằng tiếng Anh.

**Mục đích duy nhất (Single purpose).** Tra từ và cụm từ tiếng Anh gặp trên trang web, rồi lưu vào Sổ tay từ vựng Flumii.

```text
Look up English words and short phrases found on web pages in the Flumii dictionary, and save them to the user's Flumii vocabulary lists.
```

**`storage`.** Nhớ lựa chọn của Learner: trang đã tắt nút, có nhấp đúp để tra ngay hay không. Cũng giữ tạm chữ chọn từ menu để khung trên thanh công cụ tra, như khi đọc PDF.

```text
Stores the user's settings in the browser: the sites where they turned the button off, and whether a double click looks a word up at once. Also holds, for the moment it takes to open the toolbar popup, the text chosen from the context menu where the card cannot be shown, such as in a PDF. None of the settings are sent anywhere.
```

**`contextMenus`.** Thêm mục "Tra … bằng Flumii" vào menu chuột phải khi có chữ được chọn.

```text
Adds one item to the context menu of selected text, which looks that text up in Flumii.
```

**Quyền truy cập trang web (Host permission).** `https://flumii.app/*` để gọi Flumii với phiên đăng nhập có sẵn. Phần chạy trên mọi trang (`*://*/*`) để hiện nút cạnh chữ được chọn.

```text
https://flumii.app/* is used by the service worker to call Flumii's own API with the user's existing Flumii session: to look words up, save them and draft them.

The content script matches *://*/* because users read English on any site, and the lookup button must appear next to the text they select. It reads the selected text and, once the user opens the card, the paragraph around it, to find the sentence the text is in and to tell a name from a word that starts a sentence. It also reads the host of the page, for the per-site switch in the toolbar popup. All of this stays in the browser except as follows. Text is sent to Flumii only when the user looks a word up (by pressing the button, double-clicking a word, choosing the context menu item or typing in the popup) or saves a word. Selecting text by dragging sends nothing. The sentence is sent only if the user writes their own entry and presses "Lưu từ" (Save) with the sentence left in the form. The page address is never sent. The double-click lookup and the button on each site can be turned off in the toolbar popup.
```

**Mã từ xa (Remote code).** Chọn "No, I am not using remote code". Toàn bộ mã nằm trong gói.

**Dữ liệu thu thập (Data usage).** Chỉ chọn **Website content**: chữ Learner tra, và câu ví dụ khi họ lưu từ tự viết. Không chọn các loại còn lại:

- Web history: không gửi địa chỉ trang, tên miền của trang đã tắt nút chỉ nằm trong trình duyệt.
- User activity: thao tác chuột và phím chỉ được xử lý tại chỗ để hiện nút, không ghi lại hay gửi đi.
- Authentication information: trình duyệt tự gửi kèm cookie phiên, Extension không đọc cookie hay mật khẩu.
- Personally identifiable information: Extension không nhận tên hay email của Learner.

Chọn cả ba cam kết: không bán hay chuyển dữ liệu cho bên thứ ba ngoài những trường hợp được phép; không dùng dữ liệu cho việc không liên quan tới mục đích duy nhất; không dùng để xét khả năng trả nợ hay cho vay. Từ nhờ AI soạn đi qua Gemini, và từ tự thêm đi qua dịch vụ đọc văn bản của Google để tạo phát âm: đó là bên xử lý thay Flumii cho đúng mục đích trên, đã nêu trong chính sách quyền riêng tư.

## Hướng dẫn cho người duyệt

Dán vào "Test instructions" ở Chrome và "Notes for certification" ở Edge.

```text
The extension needs a free Flumii account. No test credentials are required: open https://flumii.app/dang-nhap and sign in with any Google account, or with any email address (a sign-in link is sent to it).

1. Open any English article, for example on en.wikipedia.org. Reload pages that were open before the extension was installed.
2. Double-click a word such as "agenda": a card shows its pronunciation and Vietnamese meaning.
3. Drag over a short phrase, then press the Flumii button that appears beside it.
4. In the card, press "Lưu" (Save) and tick a list to save the word.
5. Look up a word the library does not have, such as "candour" if it is still missing: "Soạn bằng AI" drafts an entry, "Tự viết từ này" opens an empty form with the sentence filled in as the example. "Lưu từ" saves it.
6. Click the toolbar icon to type a word, turn the button off for the current site, or turn off double-click lookup.
7. Sign out of Flumii: the extension is signed out as well.

The interface is in Vietnamese, for Vietnamese learners of English.
```
