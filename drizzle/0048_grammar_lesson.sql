CREATE TABLE "grammar_example" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"english" text NOT NULL,
	"vietnamese" text NOT NULL,
	"audio_uk" text,
	"audio_us" text,
	CONSTRAINT "grammar_example_lesson_id_position_unique" UNIQUE("lesson_id","position")
);
--> statement-breakpoint
CREATE TABLE "grammar_lesson" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"level" text NOT NULL,
	"position" integer NOT NULL,
	"state" text NOT NULL,
	"source" text NOT NULL,
	"explanation" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "grammar_lesson_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "grammar_example" ADD CONSTRAINT "grammar_example_lesson_id_grammar_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."grammar_lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "grammar_lesson_level_position_idx" ON "grammar_lesson" USING btree ("level","position");