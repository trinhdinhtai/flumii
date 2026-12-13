CREATE TABLE "dictation_line_note" (
	"learner_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"text" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dictation_line_note_learner_id_line_id_pk" PRIMARY KEY("learner_id","line_id")
);
--> statement-breakpoint
ALTER TABLE "dictation_line_note" ADD CONSTRAINT "dictation_line_note_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dictation_line_note" ADD CONSTRAINT "dictation_line_note_line_id_dictation_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."dictation_line"("id") ON DELETE cascade ON UPDATE no action;