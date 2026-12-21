ALTER TABLE "deck" ADD COLUMN "topic_key" text;--> statement-breakpoint
-- A Deck whose Topic has the name of a vocabulary Topic, whatever its case,
-- gets that Topic's key (ADR 0004); every other Deck has no Topic. The
-- topic table stays for Passages.
UPDATE "deck" SET "topic_key" = "vocabulary"."key"
FROM "topic", (VALUES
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
WHERE "topic"."id" = "deck"."topic_id"
	AND lower("topic"."name") = lower("vocabulary"."name");
