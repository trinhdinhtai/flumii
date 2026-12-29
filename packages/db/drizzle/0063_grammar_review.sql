CREATE TABLE "grammar_review" (
	"learner_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"rights" integer NOT NULL,
	"due_on" date,
	"answered_at" timestamp with time zone NOT NULL,
	"showing" jsonb,
	CONSTRAINT "grammar_review_learner_id_exercise_id_pk" PRIMARY KEY("learner_id","exercise_id")
);
--> statement-breakpoint
ALTER TABLE "grammar_review" ADD CONSTRAINT "grammar_review_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_review" ADD CONSTRAINT "grammar_review_exercise_id_grammar_exercise_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."grammar_exercise"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "grammar_review_learner_id_due_on_idx" ON "grammar_review" USING btree ("learner_id","due_on");--> statement-breakpoint
CREATE INDEX "grammar_review_exercise_id_idx" ON "grammar_review" USING btree ("exercise_id");