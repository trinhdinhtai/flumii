-- The TOEIC A1 "Chủ đề khác" Deck gets the new Vocabulary Topic of that name,
-- and the TOEIC A2 Công việc Deck replaces "cong-so" at 225-549. Cards are
-- kept, since they belong to Words, not Decks.
UPDATE "deck" SET "topic_key" = 'khac' WHERE "slug" = 'toeic-a1-khac';--> statement-breakpoint
DELETE FROM "deck" WHERE "slug" = 'cong-so';
