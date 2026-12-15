CREATE TABLE "study_time" (
	"learner_id" uuid NOT NULL,
	"day" date NOT NULL,
	"seconds" integer NOT NULL,
	"last_recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "study_time_learner_id_day_pk" PRIMARY KEY("learner_id","day")
);
--> statement-breakpoint
ALTER TABLE "study_time" ADD CONSTRAINT "study_time_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;