ALTER TABLE "grammar_run" ALTER COLUMN "lesson_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "grammar_run" ADD COLUMN "mix" text;--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_run_unfinished_mix_unique" ON "grammar_run" USING btree ("learner_id","mix") WHERE "grammar_run"."completed_at" is null;--> statement-breakpoint
ALTER TABLE "grammar_run" ADD CONSTRAINT "grammar_run_lesson_or_mix" CHECK (num_nonnulls("grammar_run"."lesson_id", "grammar_run"."mix") = 1);