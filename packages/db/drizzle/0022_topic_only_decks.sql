ALTER TABLE "deck" ALTER COLUMN "topic_key" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "deck_course_id_level_topic_key_unique" ON "deck" USING btree ("course_id","level","topic_key");--> statement-breakpoint
ALTER TABLE "deck" DROP COLUMN "title";--> statement-breakpoint
ALTER TABLE "deck" DROP COLUMN "description";