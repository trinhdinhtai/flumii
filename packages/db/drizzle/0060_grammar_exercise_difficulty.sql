ALTER TABLE "grammar_exercise" ADD COLUMN "difficulty" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "grammar_exercise" ADD COLUMN "point" text;--> statement-breakpoint
-- The exercises there are go from easy to hard: the first five of a lesson are easy, as the default says, and the rest are not.
UPDATE "grammar_exercise" SET "difficulty" = 2 WHERE "position" >= 5;--> statement-breakpoint
UPDATE "grammar_exercise" SET "point" = "grammar_lesson"."points"[1] FROM "grammar_lesson" WHERE "grammar_lesson"."id" = "grammar_exercise"."lesson_id";
