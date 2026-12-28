ALTER TABLE "grammar_run" ADD COLUMN "passed" boolean;--> statement-breakpoint
-- Any completed run completed its lesson before there was a pass mark, and still does, whatever its score.
UPDATE "grammar_run" SET "passed" = true WHERE "completed_at" IS NOT NULL;
