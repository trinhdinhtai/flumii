-- Every Curated Deck now needs a Vocabulary Topic (ADR 0005). The Decks
-- that had none get the Topic their Words are about; the hidden Nền tảng
-- Deck, which mixed several Topics and was replaced by the TOEIC A1 Decks,
-- is deleted. Its Words stay in the Word Library and no Card changes. Any
-- other Deck with no Topic stops the migration, naming it, to be given one
-- by hand.
UPDATE "deck" SET "topic_key" = "fix"."topic_key"
FROM (VALUES
	('cong-so', 'cong-viec'),
	('toeic-a1-khac', 'xa-hoi'),
	('moi-truong-khi-hau', 'thien-nhien')
) AS "fix" ("slug", "topic_key")
WHERE "deck"."slug" = "fix"."slug" AND "deck"."topic_key" IS NULL;--> statement-breakpoint
DELETE FROM "deck" WHERE "slug" = 'toeic-nen-tang' AND "topic_key" IS NULL;--> statement-breakpoint
DO $$
DECLARE "left" text;
BEGIN
	SELECT string_agg("slug", ', ' ORDER BY "slug") INTO "left"
	FROM "deck" WHERE "topic_key" IS NULL;
	IF "left" IS NOT NULL THEN
		RAISE EXCEPTION 'Give these Curated Decks a Vocabulary Topic first: %', "left";
	END IF;
END $$;
