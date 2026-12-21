CREATE TABLE "writing_prompt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"level" text NOT NULL,
	"type" text NOT NULL,
	"topic" text NOT NULL,
	"english" text NOT NULL,
	"vietnamese" text NOT NULL,
	"min_words" integer NOT NULL,
	"max_words" integer NOT NULL,
	"ideas" jsonb NOT NULL,
	"useful_words" jsonb NOT NULL,
	"position" integer NOT NULL,
	"state" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "writing_prompt_word_range" CHECK (0 < "writing_prompt"."min_words" and "writing_prompt"."min_words" <= "writing_prompt"."max_words")
);
--> statement-breakpoint
CREATE INDEX "writing_prompt_level_position_idx" ON "writing_prompt" USING btree ("level","position");