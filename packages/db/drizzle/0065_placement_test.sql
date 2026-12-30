CREATE TABLE "grammar_known_lesson" (
	"learner_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"known_at" timestamp with time zone NOT NULL,
	CONSTRAINT "grammar_known_lesson_learner_id_lesson_id_pk" PRIMARY KEY("learner_id","lesson_id")
);
--> statement-breakpoint
ALTER TABLE "grammar_run" DROP CONSTRAINT "grammar_run_lesson_or_mix";--> statement-breakpoint
ALTER TABLE "grammar_run" ADD COLUMN "level" text;--> statement-breakpoint
ALTER TABLE "grammar_known_lesson" ADD CONSTRAINT "grammar_known_lesson_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_known_lesson" ADD CONSTRAINT "grammar_known_lesson_lesson_id_grammar_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."grammar_lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_run_unfinished_level_unique" ON "grammar_run" USING btree ("learner_id","level") WHERE "grammar_run"."completed_at" is null;--> statement-breakpoint
ALTER TABLE "grammar_run" ADD CONSTRAINT "grammar_run_one_subject" CHECK (num_nonnulls("grammar_run"."lesson_id", "grammar_run"."mix", "grammar_run"."level") = 1);