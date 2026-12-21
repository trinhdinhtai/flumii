DROP INDEX "word_term_part_of_speech_unique";--> statement-breakpoint
ALTER TABLE "word" ADD COLUMN "learner_id" uuid;--> statement-breakpoint
ALTER TABLE "word" ADD CONSTRAINT "word_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "personal_word_unique" ON "word" USING btree ("learner_id",lower("term"),"part_of_speech") WHERE "word"."learner_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "word_term_part_of_speech_unique" ON "word" USING btree (lower("term"),"part_of_speech") WHERE "word"."learner_id" is null;