-- Words no longer belong to a Deck (ADR 0003). There are no real Learners
-- yet, so old Decks go with their Words, Cards, Enrollments and Studied Days
-- (Streaks); re-import.
UPDATE "learner" SET "undoable_review_log_id" = NULL;--> statement-breakpoint
DELETE FROM "deck";--> statement-breakpoint
CREATE TABLE "deck_word" (
	"deck_id" uuid NOT NULL,
	"word_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "deck_word_deck_id_word_id_pk" PRIMARY KEY("deck_id","word_id")
);
--> statement-breakpoint
ALTER TABLE "word" DROP CONSTRAINT "word_deck_id_key_unique";--> statement-breakpoint
ALTER TABLE "word" DROP CONSTRAINT "word_deck_id_deck_id_fk";
--> statement-breakpoint
ALTER TABLE "deck_word" ADD CONSTRAINT "deck_word_deck_id_deck_id_fk" FOREIGN KEY ("deck_id") REFERENCES "public"."deck"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_word" ADD CONSTRAINT "deck_word_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deck_word_word_id_idx" ON "deck_word" USING btree ("word_id");--> statement-breakpoint
CREATE UNIQUE INDEX "word_term_part_of_speech_unique" ON "word" USING btree (lower("term"),"part_of_speech");--> statement-breakpoint
ALTER TABLE "word" DROP COLUMN "deck_id";--> statement-breakpoint
ALTER TABLE "word" DROP COLUMN "key";--> statement-breakpoint
ALTER TABLE "word" DROP COLUMN "position";--> statement-breakpoint
ALTER TABLE "word" DROP COLUMN "retired_at";