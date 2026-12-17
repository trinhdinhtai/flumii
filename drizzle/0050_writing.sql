CREATE TABLE "writing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"prompt_id" uuid NOT NULL,
	"draft" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "writing" ADD CONSTRAINT "writing_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing" ADD CONSTRAINT "writing_prompt_id_writing_prompt_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."writing_prompt"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "writing_learner_id_prompt_id_idx" ON "writing" USING btree ("learner_id","prompt_id");--> statement-breakpoint
CREATE INDEX "writing_prompt_id_idx" ON "writing" USING btree ("prompt_id");--> statement-breakpoint
CREATE UNIQUE INDEX "writing_in_progress_unique" ON "writing" USING btree ("learner_id","prompt_id") WHERE "writing"."completed_at" is null;