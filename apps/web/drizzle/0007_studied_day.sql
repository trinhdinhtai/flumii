CREATE TABLE "studied_day" (
	"learner_id" uuid NOT NULL,
	"day" date NOT NULL,
	"review_log_id" uuid NOT NULL,
	CONSTRAINT "studied_day_learner_id_day_pk" PRIMARY KEY("learner_id","day")
);
--> statement-breakpoint
ALTER TABLE "studied_day" ADD CONSTRAINT "studied_day_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "studied_day" ADD CONSTRAINT "studied_day_review_log_id_review_log_id_fk" FOREIGN KEY ("review_log_id") REFERENCES "public"."review_log"("id") ON DELETE cascade ON UPDATE no action;