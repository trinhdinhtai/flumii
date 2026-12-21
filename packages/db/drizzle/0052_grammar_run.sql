CREATE TABLE "grammar_answer" (
	"run_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"answer" jsonb NOT NULL,
	"right" boolean NOT NULL,
	"answered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "grammar_answer_run_id_exercise_id_pk" PRIMARY KEY("run_id","exercise_id")
);
--> statement-breakpoint
CREATE TABLE "grammar_exercise" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"kind" text NOT NULL,
	"prompt" text NOT NULL,
	"data" jsonb NOT NULL,
	"explanation" text NOT NULL,
	CONSTRAINT "grammar_exercise_lesson_id_position_unique" UNIQUE("lesson_id","position")
);
--> statement-breakpoint
CREATE TABLE "grammar_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"shuffles" jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"right_count" integer,
	"exercise_count" integer
);
--> statement-breakpoint
ALTER TABLE "grammar_answer" ADD CONSTRAINT "grammar_answer_run_id_grammar_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."grammar_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_answer" ADD CONSTRAINT "grammar_answer_exercise_id_grammar_exercise_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."grammar_exercise"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_exercise" ADD CONSTRAINT "grammar_exercise_lesson_id_grammar_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."grammar_lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_run" ADD CONSTRAINT "grammar_run_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_run" ADD CONSTRAINT "grammar_run_lesson_id_grammar_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."grammar_lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "grammar_run_learner_id_lesson_id_idx" ON "grammar_run" USING btree ("learner_id","lesson_id");--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_run_unfinished_unique" ON "grammar_run" USING btree ("learner_id","lesson_id") WHERE "grammar_run"."completed_at" is null;