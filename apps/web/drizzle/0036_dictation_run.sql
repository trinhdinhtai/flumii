CREATE TABLE "dictation_line_outcome" (
	"run_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dictation_line_outcome_run_id_line_id_pk" PRIMARY KEY("run_id","line_id")
);
--> statement-breakpoint
CREATE TABLE "dictation_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "dictation_run_learner_id_lesson_id_number_unique" UNIQUE("learner_id","lesson_id","number")
);
--> statement-breakpoint
ALTER TABLE "dictation_line_outcome" ADD CONSTRAINT "dictation_line_outcome_run_id_dictation_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."dictation_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dictation_line_outcome" ADD CONSTRAINT "dictation_line_outcome_line_id_dictation_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."dictation_line"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dictation_run" ADD CONSTRAINT "dictation_run_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dictation_run" ADD CONSTRAINT "dictation_run_lesson_id_dictation_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."dictation_lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dictation_run_unfinished_unique" ON "dictation_run" USING btree ("learner_id","lesson_id") WHERE "dictation_run"."completed_at" is null;