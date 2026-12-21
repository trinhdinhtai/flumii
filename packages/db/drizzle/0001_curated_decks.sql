CREATE TABLE "deck" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"slug" text,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "deck_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "word" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deck_id" uuid NOT NULL,
	"key" text,
	"position" integer NOT NULL,
	"term" text NOT NULL,
	"part_of_speech" text NOT NULL,
	"meaning" text NOT NULL,
	"ipa" text NOT NULL,
	"example" text NOT NULL,
	"example_translation" text NOT NULL,
	"retired_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "word_deck_id_key_unique" UNIQUE("deck_id","key")
);
--> statement-breakpoint
ALTER TABLE "word" ADD CONSTRAINT "word_deck_id_deck_id_fk" FOREIGN KEY ("deck_id") REFERENCES "public"."deck"("id") ON DELETE cascade ON UPDATE no action;