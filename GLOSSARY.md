# Glossary

Ngôn ngữ chung của Flumii — ứng dụng học từ vựng tiếng Anh cho người Việt.

Các thuật ngữ dưới đây dùng trong code, tài liệu và khi trao đổi. Trên giao diện, kể cả trang của Operator, luôn dùng tên tiếng Việt thân thiện (ví dụ "chủ đề" thay cho Topic, "bài đọc" thay cho Passage), không hiện tên tiếng Anh.

## Learner (Người học)

Người dùng có tài khoản, học từ vựng trong ứng dụng. Đối tượng: người Việt học tiếng Anh cho đời sống, công việc, thi IELTS/TOEIC hay học thuật, trình độ A1 đến C1.

_Tránh_: người dùng, user.

## Visitor (Khách)

Người đang dùng Flumii mà chưa đăng nhập, kể cả **Learner** đã đăng xuất. Visitor đọc được các trang công khai, gồm lộ trình ngữ pháp và mọi **Grammar Lesson** đã đăng, nhưng không có tiến độ hay điểm, và phải đăng nhập mới làm được **Grammar Exercise** (ADR 0019).

_Tránh_: người dùng, guest.

## Friendship (Bạn bè)

Quan hệ hai chiều giữa hai **Learner**: A là bạn của B thì B cũng là bạn của A. Friendship ra đời khi một **Friend Request** được chấp nhận và mất khi một trong hai bên huỷ kết bạn; bên kia không được báo.

_Tránh_: follow, theo dõi.

## Friend Request (Lời mời kết bạn)

Lời mời một chiều, từ người gửi tới người nhận, đang chờ trả lời. Người nhận chấp nhận thì thành **Friendship**; từ chối thì lời mời mất và người gửi không được báo, nhưng phải đợi 7 ngày mới mời lại được người đó. Người gửi thu hồi được lời mời đang chờ. Nếu người nhận cũng mời lại người gửi, coi như đã chấp nhận.

## Relationship Status (Trạng thái quan hệ)

Quan hệ giữa Learner đang xem và một Learner khác, nhìn từ phía người đang xem: **chưa là bạn**, **đã gửi lời mời**, **đang chờ mình chấp nhận** hoặc **đã là bạn**.

## Friend Suggestion (Những người bạn có thể biết)

Một **Learner** được gợi ý để kết bạn, hiện ở tab Tìm bạn khi chưa gõ gì. Người có nhiều bạn chung nhất đứng trước, sau đó tới người có **Study Time** gần đây nhất trong 30 ngày. Không bao giờ gợi ý chính mình, người đã là bạn, người chưa có tên, người đang có **Friend Request** qua lại với mình hay người mà một trong hai bên đã từ chối lời mời của bên kia.

## Profile (Hồ sơ)

Trang công khai của một **Learner** với mọi Learner khác, kể cả khi chưa là bạn: ảnh đại diện, tên, ngày tham gia, **Last Active**, **Streak**, số **Word đã học**, Tổng **XP**, **XP Level** và **Study Time**. Profile không bao giờ hiện email hay Word List, Card cụ thể. Learner tự sửa được tên của mình trên Profile (tối đa 50 ký tự, không để trống), và tải lên hoặc gỡ ảnh đại diện (ADR 0012). Learner không có tên thì hiện là "Người học Flumii" và không tìm được theo tên.

## Notification (Thông báo)

Tin trong app báo cho một **Learner** về việc liên quan tới họ, ví dụ có Friend Request mới hay Friend Request của họ được chấp nhận. Notification chưa đọc cho tới khi Learner mở danh sách thông báo. Notification báo Friend Request mới sẽ mất khi lời mời đó không còn chờ.

## Operator (Người vận hành)

Người soạn, duyệt và đăng nội dung dùng chung (**Library Word**, **Course**, **Curated Deck**, **Passage**, **Dictation Lesson**, **Grammar Lesson**, **Writing Prompt**) cho mọi **Learner**.

_Tránh_: admin.

## Word Library (Thư viện từ)

Kho dùng chung chứa mọi **Library Word**. Mỗi Word chuẩn chỉ có một bản trong thư viện, dù nó nằm ở bao nhiêu **Curated Deck** hay **Word List**. **Dictionary** tra trong thư viện trước.

## Dictionary (Từ điển)

Nơi **Learner** tra một từ tiếng Anh trong mọi **Library Word**, kể cả từ chưa nằm ở Curated Deck nào đã đăng, và trong **Personal Word** của chính mình, rồi lưu vào **Word List**. Lưu một Library Word là lưu chính Word đó, không tạo bản sao. Tra hay lưu không tạo **Card**. Mỗi từ tìm thấy có kèm trình độ CEFR (A1, A2…): trình độ thấp nhất trong các **Curated Deck** đã đăng có từ đó; từ không nằm ở Deck nào đã đăng thì không có trình độ. Thư viện chưa có từ đang tra thì Learner có thể nhờ AI soạn **Word Draft**, hoặc tự viết Personal Word.

Learner cũng tra được ngay trên một **Dictation Line** đã xong, bằng cách bấm vào từ. Khi đó Dictionary chỉ đưa ra Word trùng hẳn với từ được bấm hoặc với **Base Form** của nó, từ trùng hẳn đứng trước.

Ngoài Flumii, Learner tra được trên trang web bất kỳ bằng **Extension**: cũng chỉ ra Word trùng hẳn hoặc trùng Base Form, và tra được cả cụm từ ngắn, trong đó từ đầu được đưa về Base Form (*gave up* → *give up*).

## Extension (Tiện ích Flumii)

Phần Flumii cài vào trình duyệt trên máy tính, để **Learner** tra một từ hay cụm từ ngắn gặp trên trang web bất kỳ trong **Dictionary** rồi lưu vào **Word List**, hoặc thêm **Personal Word** khi thư viện chưa có, mà không rời trang. Extension chỉ là một lối vào khác của Dictionary: không có từ, danh sách hay hạn mức riêng, và không ghi lại Learner gặp từ ở trang nào.

## Base Form (Từ gốc)

Dạng của một từ tiếng Anh dùng để tra trong **Dictionary** khi từ gặp trong câu đã biến đổi: *went* → *go*, *children* → *child*, *stopped* → *stop*. Learner lưu Word của Base Form, không lưu dạng biến đổi, trừ khi chính dạng đó cũng là một Word (*left* vừa là một Word vừa là dạng của *leave*). Dạng viết tắt có nhiều Base Form, mỗi phần một từ: *don't* là *do* và *not*. Riêng *'s* và *'d* có nhiều nghĩa nên chỉ lấy từ đứng trước (*it's* → *it*, *people's* → *people*), trừ *let's* là *let* và *us*.

_Tránh_: headword, lemma.

## Word Draft (Bản nháp từ)

Nội dung AI soạn cho một từ tiếng Anh khi Learner yêu cầu, gồm đủ các phần của một **Word**, cho một loại từ và nghĩa phổ biến nhất của loại từ đó. Một từ có nhiều loại từ thì có nhiều Word Draft để Learner chọn. Word Draft chưa phải Word: nó chỉ thành **Personal Word** khi Learner lưu, sau khi xem và sửa nếu muốn. Mỗi Learner nhờ AI soạn được tối đa 30 lượt mỗi ngày, theo múi giờ của họ; lượt AI lỗi không tính, lượt nhờ soạn một từ không có trong tiếng Anh cũng không tính. Tra trong thư viện thì không giới hạn.

## Course (Khoá học)

Nhóm lớn các **Curated Deck** cùng mục đích, ví dụ Bộ từ vựng đề xuất, IELTS, TOEIC, Mở rộng – Nâng cao. Do **Operator** quản lý.

_Tránh_: dùng "khoá học" cho một bộ từ đơn lẻ.

## Curated Deck (Bộ từ)

Một tập Library Word có thứ tự về đúng một **Vocabulary Topic**, ở một trình độ của đúng một **Course**, do **Operator** soạn và đăng, ví dụ "Môi trường" ở band IELTS 5.5–6.5. Trình độ là một nhãn theo thang của Course đó (CEFR, band IELTS hay mức điểm TOEIC). Curated Deck không có tiêu đề hay mô tả riêng: người ta gọi nó theo Vocabulary Topic, và trong một Course mỗi Vocabulary Topic có nhiều nhất một Deck ở mỗi trình độ (ADR 0005). Curated Deck chỉ *tham chiếu* Word, không sở hữu Word: gỡ một Word khỏi Deck không ảnh hưởng Card của ai. Curated Deck ở trạng thái nháp thì Learner không thấy; Deck đã ẩn thì không còn hiện trong Course.

_Tránh_: Personal Deck (đã thay bằng **Word List**).

## Word List (Danh sách từ)

Danh sách riêng của một **Learner**, chứa tham chiếu tới Word: Library Word hoặc Personal Word của chính Learner đó. Một Word có thể nằm ở nhiều Word List. Mỗi Learner luôn có danh sách mặc định **"Đã lưu"** và tạo thêm được tối đa 20 danh sách. Trên giao diện gọi chung là **"Sổ tay từ vựng"**.

## Word (Từ)

Nội dung cần học, ứng với **một nghĩa**: từ tiếng Anh + loại từ + nghĩa tiếng Việt, kèm **Definition**, phiên âm IPA và audio phát âm giọng Anh lẫn giọng Mỹ, câu ví dụ. "book (n)" và "book (v)" là hai Word khác nhau. Word là nội dung, không mang tiến độ của ai.

- **Library Word** — Word chuẩn trong **Word Library**, dùng chung, Learner chỉ đọc. Library Word luôn có Definition. Learner chỉ gặp Library Word trong bộ khi nó nằm ở ít nhất một Curated Deck đã đăng; **Dictionary** thì tra được mọi Library Word. Library Word đã có Card của ai đó thì chỉ sửa được, không xoá được.
- **Personal Word** (**Từ tự thêm**) — Word do một Learner tự thêm khi thư viện chưa có cùng từ và loại từ, tự viết hoặc lưu từ **Word Draft**, riêng tư và chỉ Learner đó sửa được. Phiên âm, câu ví dụ và Definition là tuỳ chọn; audio do app tạo, như Library Word. Hai Learner cùng thêm một từ là hai Personal Word khác nhau. Nếu sau này thư viện có Library Word cùng từ và loại từ, Learn Session coi Learner đã học Library Word đó. Xoá Personal Word thì xoá luôn Card của nó.

_Tránh_: Curated Word.

## Definition (Định nghĩa)

Câu giải thích nghĩa của một **Word** theo kiểu từ điển, gồm một câu tiếng Anh và bản dịch sát sang tiếng Việt, ví dụ "bank (n)": *an organization where people keep money and can borrow money* / *tổ chức nơi mọi người gửi tiền và vay tiền*. Definition bổ sung cho nghĩa tiếng Việt chứ không thay nó; nghĩa tiếng Việt là cách gọi ngắn gọn ("ngân hàng").

_Tránh_: dùng "nghĩa" khi ý là Definition.

## Card (Thẻ)

Thẻ ôn tập riêng của một Learner cho một Word. Card mang lịch ôn và độ nhớ của Learner đó. Một Learner có nhiều nhất một Card cho mỗi Word, dù gặp Word đó ở bao nhiêu Deck hay Word List. Ôn nhanh (lật thẻ) hay Ôn sâu (gõ lại, nghe rồi viết) chỉ là cách hỏi khác nhau của cùng một Card.

- **Tạm ẩn** — Card bị Learner đưa ra khỏi Daily Review, giữ nguyên lịch sử, khôi phục được.
- **Cần học lại** (leech) — Card đã bị chấm Quên rồi từ 4 lần trở lên sau Learn Session.

_Tránh_: dùng "từ" khi ý là Card — "từ đến hạn" thực chất là Card đến hạn.

## Word đã học

**Word** đã được đưa vào học, tức đã thành **Card** của Learner. Một Library Word cũng tính là đã học khi Learner có Personal Word cùng từ và loại từ.

_Tránh_: từ đã thuộc, từ đã giới thiệu.

## Learn Session (Học từ mới)

Buổi Learner chủ động đưa Word mới vào học từ một Curated Deck hoặc Word List. Learner phân loại từng Word chưa có Card:

- **Học** — đủ 5 Word thì vào bài, theo kiểu **Ghi nhớ sâu** (Trắc nghiệm → Trắc nghiệm ngược → Viết lại; trong code là Quiz và Quiz ngược) hoặc **Học nhanh với Flashcard** (chỉ Lật thẻ). Vòng nào cũng hỏi, không có vòng làm quen (ADR 0007). Card ra đời khi xong bài.
- **Biết rồi** — thành Card ngay, lượt đầu tính là Quá dễ.
- **Để sau** — Word bị đẩy xuống cuối: Learn Session của Learner đó chỉ hỏi lại nó sau mọi Word chưa phân loại, Word để sau trước thì hỏi trước. Để sau lần nữa thì lại xuống cuối. Chủ đề còn Word để sau thì chưa học xong.

Word chỉ trở thành Card qua Learn Session. Biết rồi và Để sau không tính vào New Word Limit.

_Tránh_: Bỏ qua (tên cũ của Để sau, khi Word bị loại hẳn).

## Deck đang học (Đang học)

**Curated Deck** mà Learner đã phân loại ít nhất một Word trong Learn Session nhưng chưa học hết: còn Word chưa thành Card, kể cả Word để sau. Một Learner có thể có nhiều Deck đang học cùng lúc, ở một hay nhiều trình độ.

_Tránh_: bộ học dở, bộ đã bắt đầu.

## Practice (Luyện lại)

Luyện thêm các Word đã có Card trong một Word List, hoặc trong một Curated Deck đã học hết. Practice không đổi lịch ôn của Card và không tính vào Studied Day hay New Word Limit.

_Tránh_: gọi Practice là ôn tập.

## New Word Limit (Giới hạn từ mới)

Số Word mới tối đa một Learner đưa vào học mỗi ngày: 200, cố định.

## Daily Review (Ôn tập hằng ngày)

Phiên ôn các Card đến hạn trong ngày. Daily Review không đưa Word mới vào học; việc đó thuộc về **Learn Session**.

Daily Review chia thành từng **lượt** tối đa 20 Card. Hết một lượt, Learner xem tổng kết rồi chọn ôn tiếp hay dừng. Có hai kiểu hỏi:

- **Ôn nhanh** — lật thẻ: hiện từ tiếng Anh, Learner nhớ nghĩa (Anh → Việt) rồi tự chấm.
- **Ôn sâu** — Learner gõ lại từ tiếng Anh (Việt → Anh) hoặc nghe rồi viết.

## Rating (Tự chấm)

Đánh giá cho một lượt ôn Card: **Quên rồi / Mơ hồ / Đã nhớ / Quá dễ**. Rating quyết định lần ôn tiếp theo của Card. Ở Ôn sâu, app gợi ý Rating theo câu trả lời: sai hoặc hiện đáp án là Quên rồi, dùng gợi ý là Mơ hồ.

## Review Count (Lần ôn tập)

Số Rating Learner đã chấm trong **Daily Review**, từ trước tới nay. Rating đầu tiên của một Card, khi học trong **Learn Session** hoặc đánh dấu Biết rồi, không tính.

## Accuracy (Độ chính xác)

Tỉ lệ Rating trong **Daily Review** 30 ngày gần nhất không phải Quên rồi. Chưa có Rating nào trong 30 ngày đó thì chưa có Accuracy.

## Mastery Tier (Bậc ghi nhớ)

Mức nhớ của một Card theo khoảng cách ôn hiện tại: bậc 1 dưới 3 ngày, bậc 2 từ 3 đến 7 ngày, bậc 3 từ 7 đến 21 ngày, bậc 4 từ 21 đến 60 ngày, bậc 5 từ 60 ngày trở lên. Card ở bậc 5 gọi là **đã thành thạo**. Card chưa vào lịch ôn (còn ở các bước học hoặc học lại ngắn) là **đang học**; Card trong lịch ôn ở bậc 1–4 là **đang ôn tập**.

## Studied Day (Ngày đã học)

Một ngày (theo múi giờ của Learner) mà Learner đạt ít nhất một điều kiện: đã ôn ít nhất 10 lượt Card; đã ôn ít nhất 1 lượt và hết Card đến hạn hôm đó; hoặc đã học xong ít nhất một bài **Learn Session**. Luyện dịch, **Dictation**, mọi việc luyện ngữ pháp và Luyện viết không tính.

## Streak (Chuỗi ngày học)

Số Studied Day liên tiếp kết thúc ở hôm nay, hoặc ở hôm qua nếu hôm nay chưa phải Studied Day — Streak không mất giữa ngày khi Learner chưa kịp học.

## XP (Lá)

Điểm thưởng một **Learner** nhận khi xong một đơn vị học trọn vẹn: mỗi Card đã chấm trong **Daily Review** (dừng giữa lượt vẫn giữ XP của các Card đã chấm), một bài **Learn Session**, một **Dictation Run** hoàn thành, một **Grammar Run** hay **Mixed Grammar Run** xong, mỗi câu trả lời trong **Grammar Review**, một **Passage** dịch xong, hoặc một **Writing** hoàn thành. Trên giao diện gọi là "lá", vì linh vật con lười ăn lá. Số XP tương xứng với công sức của đơn vị đó. **Rating** không làm đổi số XP, nhưng câu Tự gõ đúng trong Dictation và **Grammar Exercise** trả lời đúng trong một lượt được thêm XP, vì app chấm chứ Learner không tự chấm; Rating đã hoàn tác thì không có XP. **Practice**, **Placement Test** và Word đánh dấu Biết rồi không có XP. Làm lại một Dictation Lesson hay Passage đã hoàn thành trước đó, làm Grammar Run từ lượt thứ hai của cùng một bài, làm Mixed Grammar Run, hay viết Writing mới cho một **Writing Prompt** đã hoàn thành, thì chỉ được một nửa XP; nộp lại trong cùng một Writing không có thêm XP. XP đã nhận không bao giờ bị trừ, kể cả khi nội dung đã học bị xoá hay ẩn.

Mỗi Learner có hai con số:

- **Tổng XP** — mọi XP từ trước tới nay, kể cả phần quy đổi từ việc học trước khi có XP. Hiện công khai trên **Profile**.
- **XP tuần** — XP kiếm được từ 0 giờ thứ Hai tuần này, theo múi giờ của Learner; sang tuần mới thì bắt đầu lại từ 0.

XP nói về khối lượng đã học, Streak nói về sự đều đặn; hai thứ không thay nhau.

_Tránh_: điểm, điểm kinh nghiệm.

## XP Level (Cấp)

Số nói một **Learner** đã học nhiều tới đâu, tính thẳng từ Tổng **XP**: ai cũng bắt đầu ở Cấp 1, và lên từ Cấp N tới Cấp N+1 cần thêm 50 × N XP, nên Cấp 2 cần tổng 50 XP, Cấp 5 cần 500, Cấp 10 cần 2.250. Không có cấp cao nhất. Vì XP không bao giờ bị trừ nên Learner không tụt cấp, trừ khi hoàn tác chính **Rating** vừa đưa mình lên cấp. XP Level hiện công khai trên **Profile** và cạnh tên trong danh sách bạn bè; còn thiếu bao nhiêu XP để lên cấp thì chỉ mình Learner thấy. XP Level không mở khoá nội dung nào.

XP Level nói về công sức, không nói Learner giỏi tiếng Anh tới đâu; A1, A2… là **trình độ** của nội dung, không phải cấp.

_Tránh_: cấp độ, trình độ, level (đứng một mình).

## Study Time (Thời gian học)

Tổng thời gian một **Learner** thực sự học trên các màn học toàn màn hình: **Daily Review**, **Learn Session**, **Practice**, học Word List, luyện dịch **Passage**, **Dictation**, làm bài ngữ pháp (**Grammar Run**, **Grammar Review**, **Mixed Grammar Run**, **Placement Test**) và Luyện viết. Chỉ những giây tab đang hiện và Learner có thao tác trong 60 giây gần nhất mới được tính; để màn học mở rồi bỏ đi thì không tính. Được lưu theo ngày, theo múi giờ của Learner, và chỉ có từ ngày tính năng ra mắt (ADR 0011).

## Last Active (Hoạt động lần cuối)

Lúc gần nhất **Learner** hoạt động: kiếm được **XP** (không tính XP quy đổi), có **Study Time**, đăng nhập hoặc được làm mới phiên đăng nhập (mỗi ngày một lần khi mở app). Learner chưa từng làm gì thì tính từ lúc tham gia, nên Profile luôn có Last Active. Trong một ngày, Profile hiện theo phút và giờ ("Vừa xong", "5 phút trước", "3 giờ trước"); quá một ngày thì hiện theo ngày ("Hôm qua", "3 ngày trước"), và sau một tháng thì hiện ngày cụ thể.

## Topic (Chủ đề bài đọc)

Chủ đề theo tình huống mà một **Passage** thuộc về, ví dụ Họp hành, IT & Phần mềm hay Môi trường. Danh sách Topic do **Operator** quản lý và chỉ dùng cho Luyện dịch. Curated Deck không dùng Topic mà dùng **Vocabulary Topic** (ADR 0004).

## Vocabulary Topic (Chủ đề từ vựng)

Chủ đề ngữ nghĩa mà một **Curated Deck** thuộc về, ví dụ Con người & Quan hệ, Ăn uống hay Công việc. Đây là danh sách cố định trong code, dùng chung cho mọi **Course**; Operator chỉ chọn, không thêm hay sửa. Mỗi Vocabulary Topic có một key không dấu ổn định, ví dụ `cong-viec`. Mọi Curated Deck có đúng một Vocabulary Topic; trang khoá học nhóm Deck theo Vocabulary Topic, theo thứ tự của danh sách.

## Passage (Bài đọc)

Một đoạn văn tiếng Anh kèm bản tiếng Việt khớp nhau từng **Sentence**, có trình độ (A1, A2…), độ dài và **Topic**. Passage do **Operator** đăng thì dùng chung; Passage riêng do một **Learner** tạo chỉ Learner đó thấy, trừ khi họ đề xuất và Operator đăng.

Độ dài của Passage đo bằng số **Sentence**:

- **Ngắn** — 4 đến 6 Sentence, khoảng 80 từ tiếng Anh.
- **Vừa** — 8 đến 12 Sentence, khoảng 180 từ tiếng Anh.
- **Dài** — 15 đến 20 Sentence, khoảng 350 từ tiếng Anh.

_Tránh_: bài, đoạn văn, bài dịch.

## Sentence (Câu)

Một cặp đoạn tiếng Anh – tiếng Việt ở một vị trí cố định trong **Passage**; là đơn vị để luyện dịch. Một Sentence có thể gồm nhiều câu theo dấu chấm.

## Accepted Translation (Đáp án)

Một bản dịch được chấp nhận của một **Sentence** theo một chiều dịch (Anh → Việt hoặc Việt → Anh): ban đầu là chính đoạn bên kia của Sentence, sau đó có thêm các bản dịch của Learner được AI chấm đúng.

_Tránh_: đáp án mẫu, bản dịch chuẩn.

## Dictation (Luyện nghe)

Cách luyện nghe: Learner nghe từng **Dictation Line** rồi gõ lại đúng câu tiếng Anh vừa nghe. Dictation không tạo Card, không đổi lịch ôn và không tính vào **Studied Day**.

## Dictation Collection (Bộ bài nghe)

Nhóm các **Dictation Lesson** cùng loại, ví dụ Hội thoại, Đoạn văn ngắn, Luyện nghe TOEIC. Ứng dụng có sẵn 14 bộ, theo thứ tự: Đoạn văn ngắn, Hội thoại, Truyện thiếu nhi, Luyện nghe TOEIC, Luyện nghe IELTS, Video ngẫu nhiên, Tin tức, TED, Luyện nghe TOEFL, Tiếng Anh y khoa (OET), Phát âm IPA, Con số, Đánh vần tên riêng, Học qua bài hát. Bộ Học qua bài hát chỉ chứa **Song Lesson** và AI không soạn bài cho bộ này. **Operator** vẫn thêm, đổi tên, đổi thứ tự hay xoá được, trừ bộ Học qua bài hát: bộ này không xoá được vì Song Lesson chỉ tạo được ở đây. Mỗi bộ có sẵn có một kiểu bài riêng để AI soạn đúng loại, gắn với slug của bộ nên vẫn giữ khi đổi tên; bộ Operator thêm sau thì AI soạn theo tên. Dictation Collection nói về loại bài, không nói về nội dung như **Topic** hay **Vocabulary Topic**.

_Tránh_: chủ đề.

## Dictation Lesson (Bài nghe)

Một bài nghe tiếng Anh gồm các **Dictation Line** theo thứ tự, có trình độ (A1, A2…) và thuộc một **Dictation Collection**. Do **Operator** soạn và đăng; bài chỉ đăng được khi mọi Dictation Line có đủ audio giọng Anh và giọng Mỹ, trừ **Song Lesson**. Dictation Lesson không phải **Passage**: Passage viết để đọc và dịch, Dictation Lesson viết để nghe. Bài có thể có mô tả: một câu ngắn nói bài về chuyện gì, không chép lại câu nào trong bài để khỏi lộ đáp án.

_Tránh_: gọi tắt là Lesson (dễ lẫn với bài trong **Learn Session**).

## Song Lesson (Bài hát)

Một **Dictation Lesson** lấy âm thanh từ một bài hát có thật trên YouTube, thay vì giọng đọc máy. Song Lesson mang tên bài hát và tên ca sĩ; trình độ do Operator chọn theo độ khó của lời. Mỗi **Dictation Line** là một dòng lời bài hát, ứng với một đoạn của video (từ lúc dòng đó bắt đầu tới lúc dòng sau bắt đầu). Câu hát không có người nói và không có audio giọng Anh hay giọng Mỹ, nhưng vẫn có bản dịch tiếng Việt và cách đọc từng từ. **Operator** chép lời và đánh dấu lúc bắt đầu mỗi dòng; AI chỉ dịch và thêm cách đọc, không viết lời. Song Lesson đăng được khi mọi dòng đã có mốc thời gian.

Dòng có lời giống hệt một dòng trước đó trong bài, như điệp khúc hát lại, là **dòng lặp**; lời được so như khi chấm chính tả, nên chữ hoa, dấu câu và khoảng trắng thừa không tính: Learner không phải gõ, lời hiện sẵn, và dòng lặp không tính vào kết quả hay vào việc Dictation Run hoàn thành.

Learner luôn thấy video khi làm bài. Khi video không còn phát được (bị gỡ hoặc chặn nhúng), Song Lesson tự ẩn cho tới khi Operator thay video khác; kết quả cũ của Learner vẫn giữ.

_Tránh_: bài nhạc, MV.

## Dictation Line (Câu nghe)

Một câu trong **Dictation Lesson**, đủ ngắn để nghe một lượt rồi gõ lại, kèm người nói, audio và bản dịch tiếng Việt. Trên giao diện gọi là "câu". Trong một **Dictation Run**, mỗi Dictation Line ở một trong ba trạng thái:

- **Tự gõ đúng** — Learner gõ đúng cả câu mà chưa xem từ nào của đáp án, dù trước đó có gõ sai.
- **Đã xem đáp án** — Learner bỏ qua câu, hoặc đã xem ít nhất một từ của đáp án.
- **Chưa làm** — chưa thuộc hai trạng thái trên.

Dòng lặp của **Song Lesson** không có trạng thái nào trong ba trạng thái này: Learner không gõ nó.

Tên riêng trong Dictation Line chỉ là tên phổ biến, nghe sao viết vậy (Tom, Anna, Ben): không có gợi ý tên riêng, nên Learner phải tự viết được mọi từ mình nghe.

Mỗi từ của Dictation Line có thể kèm cách đọc: IPA giọng Anh và giọng Mỹ, cùng audio của riêng từ đó. Khi câu đã xong (gõ đúng hoặc bỏ qua câu) hay là dòng lặp, Learner bấm vào từ để nghe, xem cả hai giọng (**Song Lesson** chỉ có một giọng), tra nghĩa trong **Dictionary** và lưu vào **Word List**. Câu chưa xong thì không tra được, để khỏi lộ đáp án. Số viết bằng chữ số (*26th*) chỉ có cách đọc, không tra nghĩa. Audio từng từ là giọng đọc chung với **Word**: từ đã có trong Kho từ vựng thì dùng lại file của Word đó, nên có thể khác giọng người nói trong câu. Từ chỉ có trong Dictation Line không tự trở thành Word; Learner có thể tự thêm nó thành **Personal Word**.

Nghĩa tra được là nghĩa của Word, không phải nghĩa riêng trong câu, nên có thể khác nghĩa của từ trong câu đó; bản dịch của câu mới cho biết nghĩa trong câu.

_Tránh_: Sentence (chỉ dùng cho Passage); Name Hint (gợi ý tên riêng, đã bỏ).

## Grammar Highlight (Ngữ pháp trong câu)

Một **Grammar Point** đáng học trong một **Dictation Line**: tên điểm ngữ pháp, phần chữ của câu dùng điểm đó, và một hai dòng tiếng Việt nói vì sao câu này dùng nó. Grammar Highlight dẫn tới **Grammar Lesson** đã đăng dạy điểm đó, nếu có: bài có trình độ cao nhất mà không vượt trình độ của Dictation Lesson, hoặc bài thấp nhất khi mọi bài đều cao hơn. Nó bổ sung cho Grammar Lesson chứ không thay, vì không dạy điểm ngữ pháp từ đầu. Mỗi câu có nhiều nhất hai Grammar Highlight, chọn theo trình độ của **Dictation Lesson**; câu không có gì đáng học thì không có cái nào. Trong một Dictation Lesson, mỗi Grammar Point được giải thích nhiều nhất hai lần. **Song Lesson** không có Grammar Highlight. Learner chỉ xem được khi câu đã xong (gõ đúng hoặc bỏ qua câu), để khỏi lộ đáp án.

_Tránh_: Grammar Note (dễ lẫn với **Line Note**, là điều Learner tự ghi).

## Line Note (Ghi chú)

Điều một **Learner** tự ghi lại cho mình về một **Dictation Line**, ví dụ từ hay nghe nhầm hay cách nối âm. Trên giao diện gọi là "ghi chú", nằm ngay dưới câu và chỉ hiện khi câu đã xong (gõ đúng hoặc bỏ qua câu), vì ghi chú thường có chữ của đáp án. Mỗi Learner có nhiều nhất một Line Note cho mỗi câu, dài tối đa 1000 ký tự, và chỉ mình họ thấy. Line Note gắn với câu chứ không gắn với **Dictation Run**: làm lại bài vẫn còn. Xoá hết chữ là xoá ghi chú.

## Dictation Run (Lần làm bài)

Một lần một **Learner** làm một **Dictation Lesson** từ đầu. Dictation Run **hoàn thành** khi không còn **Dictation Line** nào chưa làm; số lần hoàn thành của bài là số Dictation Run đã hoàn thành. Làm lại cả bài là bắt đầu Dictation Run mới. Làm lại riêng các câu đã xem đáp án thì không tạo Dictation Run và không đổi kết quả cũ.

Trên danh sách bài, "lượt nghe" của một Dictation Lesson là tổng số Dictation Run của mọi Learner, kể cả chưa hoàn thành. Dictation Run bắt đầu từ câu đầu tiên làm xong, nên chỉ mở bài ra thì chưa tính.

_Tránh_: Luyện lại (tên của **Practice**).

## Grammar Point (Điểm ngữ pháp)

Một quy tắc tiếng Anh nhỏ, học riêng được, ví dụ câu bị động hay câu hỏi đuôi. Các Grammar Point nằm trong một danh mục chung, mỗi điểm có một tên duy nhất. Một Grammar Point có thể chưa có **Grammar Lesson** nào dạy, hoặc có nhiều bài ở các trình độ khác nhau.

## Grammar Group (Nhóm ngữ pháp)

Nhóm các **Grammar Point** cùng loại, để tìm bài theo chủ điểm thay vì theo trình độ. Đây là danh sách cố định, theo thứ tự: Các thì; Câu điều kiện và câu ước; Mệnh đề và câu phức; Động từ và động từ khuyết thiếu; Danh từ, đại từ và mạo từ; Tính từ, trạng từ và so sánh; Giới từ; Cấu trúc câu và nhấn mạnh. **Operator** không thêm hay sửa. Mỗi Grammar Point thuộc đúng một Grammar Group. **Grammar Lesson** dạy các điểm thuộc nhiều nhóm thì hiện ở từng nhóm đó.

Grammar Group khác nhóm điểm dễ nhầm của **Mixed Grammar Run**, vốn có thể gộp các điểm từ nhiều Grammar Group.

_Tránh_: Topic, Vocabulary Topic (là chủ đề của bài đọc và bộ từ).

## Grammar Lesson (Bài ngữ pháp)

Một bài học về một **Grammar Point**, hoặc vài Grammar Point gần nhau như câu điều kiện loại 1 và loại 2, ở một trình độ CEFR (A1, A2…), ví dụ "Câu bị động cơ bản" ở A2. Cùng một điểm ngữ pháp mà học ở nhiều trình độ thì là nhiều Grammar Lesson khác nhau. Mỗi bài gồm phần giải thích bằng tiếng Việt, các câu ví dụ có bản dịch và audio, và một ngân hàng câu bài tập (**Grammar Exercise**) để luyện.

Bài **hoàn thành** khi Learner có một **Grammar Run** đạt từ 70% số câu đúng, và hiện điểm cao nhất của Learner. Bài đã hoàn thành từ trước khi có ngưỡng này thì vẫn là hoàn thành.

Bài **đã luyện** khi Learner đã có lượt xong nhưng chưa lượt nào đạt. Bài đã luyện cũng hiện điểm cao nhất, nhưng không có dấu hoàn thành và không tính vào tiến độ của trình độ.

Bài **đã biết** khi Learner chưa hoàn thành bài nhưng đã chứng tỏ mình biết qua **Placement Test**. Bài đã biết không có điểm; Learner vẫn luyện được, và đạt từ 70% thì bài thành hoàn thành. Cả bài hoàn thành và bài đã biết đều tính vào tiến độ của trình độ. Learner không tự đánh dấu đã biết.

Các Grammar Lesson được sắp thành một lộ trình chung, dùng cho mọi **Learner** và không chia theo **Course** hay kỳ thi. Trong mỗi trình độ, bài đi theo thứ tự **Operator** đặt, nhưng Learner mở được bài nào cũng được, không phải học bài trước. Operator tự đặt tên bài, chọn Grammar Point bài dạy, soạn và đăng Grammar Lesson; bài chỉ đăng được khi mọi câu ví dụ có audio giọng Anh và giọng Mỹ, và ngân hàng có đủ câu cho một lượt đầu tiên. **Visitor** cũng đọc được mọi bài đã đăng. Grammar Lesson ở trạng thái nháp thì Learner và Visitor không thấy; bài đã ẩn thì không còn hiện trong lộ trình, nhưng kết quả cũ của Learner vẫn giữ. Grammar Lesson không tạo **Card** (ADR 0013).

_Tránh_: gọi tắt là Lesson (dễ lẫn với bài trong **Learn Session** và **Dictation Lesson**).

## Grammar Exercise (Câu bài tập)

Một câu hỏi trong ngân hàng của một **Grammar Lesson**, gắn với một **Grammar Point** mà bài dạy và có độ khó từ 1 (dễ) đến 3 (khó). Mỗi câu có đáp án và một lời giải thích ngắn bằng tiếng Việt, và thuộc một trong tám dạng:

- **Trắc nghiệm** — chọn một trong bốn đáp án.
- **Điền từ** — viết dạng đúng của từ trong ngoặc.
- **Sửa lỗi** — viết lại câu sai cho đúng.
- **Sắp xếp từ** — xếp các từ thành câu; dấu câu cuối câu có sẵn.
- **Viết lại câu** — viết lại câu theo yêu cầu.
- **Điền đoạn văn** — điền nhiều chỗ trống trong một đoạn.
- **Đúng hay sai** — xét một câu đúng hay sai, nếu sai thì sửa.
- **Ghép vế** — ghép hai vế thành câu.

App tự chấm, không dùng AI: một câu có thể có nhiều đáp án được chấp nhận. Chữ hoa, dấu phẩy, dấu câu cuối câu và khoảng trắng thừa không tính; dạng viết tắt và dạng đầy đủ (*weren't* / *were not*) là một, vì bài kiểm tra ngữ pháp chứ không kiểm tra tai nghe. Câu Điền từ vẫn đúng khi Learner gõ lại cả câu. Điền đoạn văn và Ghép vế phải đúng hết mới được tính là đúng; ở dạng Đúng hay sai, câu sai phải sửa được mới tính là đúng.

Learner trả lời mỗi Grammar Exercise một lần trong một **Grammar Run**, rồi thấy ngay đúng hay sai, đáp án và lời giải thích.

## Grammar Run (Lượt luyện tập)

Một lần một **Learner** làm 8 **Grammar Exercise** rút từ ngân hàng của một **Grammar Lesson**, xếp từ dễ đến khó. 8 câu được chốt lúc bắt đầu lượt; bỏ dở thì lần sau làm tiếp từ chỗ đang dừng. Lượt đầu tiên của Learner ở một bài chỉ có câu độ khó 1–2 thuộc các dạng Trắc nghiệm, Điền từ, Sắp xếp từ, Đúng hay sai và Ghép vế; các lượt sau có đủ ba độ khó và tám dạng. Câu chưa gặp được rút trước, rồi tới câu gặp lâu nhất.

Lượt **xong** khi cả 8 câu đã được trả lời, dù đúng hay sai; câu sai không quay lại trong lượt. **Điểm** của lượt là số câu đúng trên tổng số câu. Khi Operator xoá hay đổi đáp án đúng của một trong 8 câu, lượt chưa xong có câu đó bị huỷ; lượt đã xong giữ nguyên điểm.

_Tránh_: nói một lượt "hoàn thành" (lượt thì "xong", **Grammar Lesson** mới "hoàn thành").

## Grammar Review (Ôn câu sai)

Việc một **Learner** làm lại các **Grammar Exercise** mình từng trả lời sai trong **Grammar Run** hay **Mixed Grammar Run**. Câu sai quay lại vào ngày mai; mỗi lần đúng thì khoảng cách dài thêm, lần lượt 1, 3, 7 rồi 16 ngày, và đúng cả bốn lần thì câu **đã thuộc**, không quay lại nữa. Sai ở bất cứ đâu thì câu về lại mốc 1 ngày; trả lời đúng ngoài Grammar Review không đổi lịch. Mỗi lần ôn tối đa 8 câu, câu quá hạn lâu nhất trước. Câu bị Operator xoá thì rời khỏi Grammar Review.

Grammar Review tách khỏi **Daily Review**: không có **Card**, không có **Rating** (ADR 0018).

_Tránh_: Daily Review, Ôn tập (là ôn Card).

## Mixed Grammar Run (Ôn tập trộn)

Một lần một **Learner** làm 8 **Grammar Exercise** độ khó 2–3 về một nhóm **Grammar Point** dễ nhầm với nhau, ví dụ "Be hay do?". Câu lấy từ ngân hàng của các **Grammar Lesson** dạy những điểm đó, chia đều các điểm, và không cho biết câu thuộc điểm nào khi chưa trả lời. Các nhóm là một danh sách chung, mở được bất cứ lúc nào. Mỗi nhóm giữ điểm cao nhất của Learner, nhưng kết quả không làm Grammar Lesson nào hoàn thành.

## Placement Test (Kiểm tra đầu vào)

Bài kiểm tra cho một trình độ CEFR của lộ trình ngữ pháp, để **Learner** khỏi học lại bài mình đã biết. Mỗi **Grammar Lesson** của trình độ góp 2 câu độ khó 2; bài thiếu câu độ khó 2 thì lấy câu khó hơn, rồi mới tới câu dễ hơn. Đúng từ 80% số câu là **đạt**: các bài đúng cả 2 câu thành **đã biết**, bài còn sai vẫn phải học. Không đạt thì không bài nào thành đã biết. Làm lại được bất cứ lúc nào, với câu khác. Câu sai ở đây không vào **Grammar Review**, vì Learner có thể chưa học điểm đó. Trên giao diện, một trình độ của lộ trình còn gọi là "chặng".

## Accepted Spelling (Cách viết khác)

Một cách viết khác của cùng lời nói trong một **Dictation Line** mà vẫn được tính đúng, ví dụ *color* cho *colour* hay *10* cho *ten*. Cách nói khác, như *it is* cho *it's*, không phải Accepted Spelling vì nghe khác nhau.

_Tránh_: Accepted Translation (chỉ dùng cho Luyện dịch).

## Writing Type (Dạng bài viết)

Nhóm các **Writing Prompt** cùng kiểu bài, tức chế độ luyện viết. Đây là danh sách cố định: Dịch câu, Dịch đoạn, TOEIC Writing, IELTS Writing; **Operator** chỉ chọn, không thêm hay sửa. Mỗi dạng có cách soạn đề và cách nhận xét riêng, ví dụ đề TOEIC Writing viết email thì xét cả cách mở đầu và kết thư. Writing Type nói về kiểu bài, không nói về nội dung như **Topic** hay **Vocabulary Topic**.

Dịch câu khác ba dạng còn lại ở cách Learner chọn và làm: mỗi đề Dịch câu là một câu, Learner thấy câu tiếng Việt và viết câu tiếng Anh; câu tiếng Anh của đề là bản tham khảo, Learner không thấy khi đang viết. Learner không chọn từng câu mà chọn một chủ đề (và có thể một trình độ), rồi viết lần lượt các câu của chủ đề đó trên cùng một màn. Mỗi câu vẫn là một Writing Prompt và mỗi bài dịch vẫn là một **Writing**. Câu tiếng Anh của đề là đáp án mẫu đầu tiên, và một câu nộp được chấm Đúng hay Sai (ADR 0015).

_Tránh_: chủ đề.

## Writing Prompt (Đề viết)

Một đề bài tiếng Anh kèm bản dịch tiếng Việt, để **Learner** viết theo trong Luyện viết. Mỗi đề có trình độ CEFR (A1–C1), thuộc một **Writing Type**, nói về một chủ đề trong danh sách cố định (Du lịch, Ẩm thực, Văn phòng, Nhà cửa, Mua sắm, Trường học, Sức khoẻ, Thời tiết, Sở thích, Công nghệ, Giao thông, Lễ hội, Môi trường, Cảm xúc; Operator chỉ chọn) và có số từ gợi ý theo trình độ; đề A1–B1 có thêm vài ý gợi ý bằng tiếng Việt và vài từ nên dùng. **Operator** soạn, duyệt và đăng; đề nháp thì Learner không thấy, đề đã ẩn thì không còn hiện trong danh sách đề nhưng Writing cũ vẫn xem được. Đề đã có Writing của ai đó thì không xoá được. Writing Prompt không gắn với **Course**, và chủ đề của nó không phải **Topic** hay **Vocabulary Topic**.

_Tránh_: Essay, Passage (chỉ dùng cho Luyện dịch).

## Writing (Bài viết)

Đoạn văn một **Learner** viết cho một **Writing Prompt**, riêng tư, chỉ Learner đó thấy. Một Learner có thể có nhiều Writing cho cùng một đề; Writing chưa nộp lần nào là bài **đang viết**, được giữ lại để viết tiếp. Learner nộp để AI chấm, chỉ khi bài dài từ một nửa mức thấp tới gấp đôi mức cao của số từ gợi ý, rồi có thể sửa và nộp lại nhiều lần trong cùng một Writing; mỗi lần nộp giữ cả bài lẫn **Writing Feedback**. Writing **hoàn thành** khi lần nộp đầu tiên được chấm xong. Mỗi Learner được AI chấm tối đa 10 lần nộp mỗi ngày, theo múi giờ của họ, tách riêng với lượt soạn **Word Draft**; lượt AI lỗi không tính, còn bài lạc đề hay không phải tiếng Anh vẫn tính vì AI đã chấm. Learner xoá được Writing của mình. Luyện viết không tạo **Card** và không tính vào **Studied Day**.

_Tránh_: Essay, bài luận.

## Writing Feedback (Nhận xét)

Phần AI trả về cho một lần nộp **Writing**, bằng tiếng Việt: các chỗ sửa (đoạn sai, cách sửa, loại lỗi ngữ pháp, từ vựng, chính tả hay dấu câu, kèm giải thích ngắn), một nhận xét chung và một bản viết lại tự nhiên hơn mà vẫn giữ ý của Learner. Nhận xét theo trình độ của **Writing Prompt**: mọi lỗi sai đều được chỉ ra, nhưng giải thích đơn giản ở A1–A2, chỉ góp ý cách nói chưa tự nhiên từ B1 trở lên, và bản viết lại không dùng từ hay cấu trúc khó hơn trình độ của đề. Writing Feedback không có điểm số (ADR 0014), trừ Dịch câu: mỗi lần nộp một câu Dịch câu có thêm kết quả Đúng hoặc Sai, so với đáp án mẫu trước rồi mới hỏi AI (ADR 0015).

_Tránh_: điểm, band.
