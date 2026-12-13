-- The Dictation Collections every install starts with, in this order. An Operator may still
-- rename, move or delete them; one that is already there, by slug or by name, is left as it is.
INSERT INTO "dictation_collection" ("slug", "name", "position", "created_at") VALUES
	('truyen-thieu-nhi', 'Truyện thiếu nhi', 2, now()),
	('video-ngau-nhien', 'Video ngẫu nhiên', 5, now()),
	('tin-tuc', 'Tin tức', 6, now()),
	('ted', 'TED', 7, now()),
	('toefl', 'Luyện nghe kiểu TOEFL', 8, now()),
	('oet', 'Tiếng Anh y khoa (OET)', 9, now()),
	('ipa', 'Phát âm IPA', 10, now()),
	('con-so', 'Con số', 11, now()),
	('danh-van-ten', 'Đánh vần tên riêng', 12, now())
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "dictation_collection" AS c SET "position" = v.position
FROM (VALUES
	('truyen-ngan', 0), ('hoi-thoai', 1), ('truyen-thieu-nhi', 2), ('toeic', 3), ('ielts', 4),
	('video-ngau-nhien', 5), ('tin-tuc', 6), ('ted', 7), ('toefl', 8), ('oet', 9),
	('ipa', 10), ('con-so', 11), ('danh-van-ten', 12)
) AS v(slug, position)
WHERE c.slug = v.slug;--> statement-breakpoint
-- Collections an Operator added keep their order, after these.
UPDATE "dictation_collection" AS c SET "position" = 13 + o.rank
FROM (
	SELECT "id", row_number() OVER (ORDER BY "position", "created_at") - 1 AS rank
	FROM "dictation_collection"
	WHERE "slug" NOT IN ('truyen-ngan', 'hoi-thoai', 'truyen-thieu-nhi', 'toeic', 'ielts', 'video-ngau-nhien',
		'tin-tuc', 'ted', 'toefl', 'oet', 'ipa', 'con-so', 'danh-van-ten')
) AS o
WHERE c.id = o.id;
