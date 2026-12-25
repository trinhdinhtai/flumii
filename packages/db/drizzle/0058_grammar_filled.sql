ALTER TABLE "dictation_lesson" ADD COLUMN "grammar_filled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Lessons created from a file with Grammar Highlights before this column.
UPDATE "dictation_lesson" SET "grammar_filled" = true WHERE EXISTS (SELECT 1 FROM "dictation_line" WHERE "dictation_line"."lesson_id" = "dictation_lesson"."id" AND "dictation_line"."grammar_highlights" <> '[]'::jsonb);
