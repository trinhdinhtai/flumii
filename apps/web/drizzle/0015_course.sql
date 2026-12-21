-- Every Curated Deck now belongs to a Course. Existing Decks have none, so
-- they go (with their Enrollments) and are re-imported into their Course;
-- Library Words and Cards stay.
DELETE FROM "deck";--> statement-breakpoint
CREATE TABLE "course" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY (sequence name "course_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"level_scale" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "course_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "deck" ADD COLUMN "course_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "deck" ADD COLUMN "level" text NOT NULL;--> statement-breakpoint
ALTER TABLE "deck" ADD COLUMN "state" text NOT NULL;--> statement-breakpoint
ALTER TABLE "deck" ADD CONSTRAINT "deck_course_id_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."course"("id") ON DELETE no action ON UPDATE no action;