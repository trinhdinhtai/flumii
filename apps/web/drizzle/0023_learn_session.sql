CREATE TABLE "skipped_word" (
	"learner_id" uuid NOT NULL,
	"word_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "skipped_word_learner_id_word_id_pk" PRIMARY KEY("learner_id","word_id")
);
--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "origin" text DEFAULT 'lesson' NOT NULL;--> statement-breakpoint
ALTER TABLE "skipped_word" ADD CONSTRAINT "skipped_word_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skipped_word" ADD CONSTRAINT "skipped_word_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE cascade ON UPDATE no action;