CREATE TABLE "xp_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"kind" text NOT NULL,
	"review_log_id" uuid,
	"earned_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "xp_entry" ADD CONSTRAINT "xp_entry_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_entry" ADD CONSTRAINT "xp_entry_review_log_id_review_log_id_fk" FOREIGN KEY ("review_log_id") REFERENCES "public"."review_log"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "xp_entry_learner_id_earned_at_idx" ON "xp_entry" USING btree ("learner_id","earned_at");--> statement-breakpoint
CREATE INDEX "xp_entry_review_log_id_idx" ON "xp_entry" USING btree ("review_log_id");