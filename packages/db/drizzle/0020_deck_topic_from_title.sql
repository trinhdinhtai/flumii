-- A Deck with no Vocabulary Topic whose title is the name of one, whatever
-- its case, gets that Topic's key: the TOEIC A1 Decks are named after their
-- Topic but were imported without one (ADR 0004).
UPDATE "deck" SET "topic_key" = "vocabulary"."key"
FROM (VALUES
	('con-nguoi', 'Con người & Quan hệ'),
	('cam-xuc', 'Cảm xúc & Tính cách'),
	('suc-khoe', 'Cơ thể & Sức khoẻ'),
	('an-uong', 'Ăn uống'),
	('nha-cua', 'Nhà cửa & Đời sống'),
	('kinh-te', 'Kinh tế & Tiền bạc'),
	('giao-duc', 'Giáo dục'),
	('cong-viec', 'Công việc'),
	('du-lich', 'Du lịch & Giao thông'),
	('do-thi', 'Đô thị & Nơi chốn'),
	('thien-nhien', 'Thiên nhiên & Môi trường'),
	('khoa-hoc', 'Khoa học & Công nghệ'),
	('truyen-thong', 'Truyền thông'),
	('van-hoa', 'Văn hoá & Nghệ thuật'),
	('the-thao', 'Thể thao & Giải trí'),
	('xa-hoi', 'Xã hội & Pháp luật'),
	('thoi-gian', 'Thời gian & Số lượng'),
	('ngu-phap', 'Từ ngữ pháp'),
	('hanh-dong', 'Hành động chung'),
	('tinh-chat', 'Tính chất & Mô tả'),
	('khai-niem', 'Khái niệm chung')
) AS "vocabulary" ("key", "name")
WHERE "deck"."topic_key" IS NULL
	AND lower("deck"."title") = lower("vocabulary"."name");
