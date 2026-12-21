CREATE TABLE "dictation_collection" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dictation_collection_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "dictation_lesson" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_id" uuid NOT NULL,
	"title" text NOT NULL,
	"level" text NOT NULL,
	"state" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "dictation_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"speaker" text NOT NULL,
	"voice" text NOT NULL,
	"english" text NOT NULL,
	"vietnamese" text NOT NULL,
	"name_hints" jsonb NOT NULL,
	"accepted_spellings" jsonb NOT NULL,
	CONSTRAINT "dictation_line_lesson_id_position_unique" UNIQUE("lesson_id","position")
);
--> statement-breakpoint
ALTER TABLE "dictation_lesson" ADD CONSTRAINT "dictation_lesson_collection_id_dictation_collection_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."dictation_collection"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dictation_line" ADD CONSTRAINT "dictation_line_lesson_id_dictation_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."dictation_lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dictation_collection_name_unique" ON "dictation_collection" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "dictation_lesson_collection_id_idx" ON "dictation_lesson" USING btree ("collection_id");--> statement-breakpoint
INSERT INTO "dictation_collection" ("slug", "name", "position", "created_at") VALUES
	('hoi-thoai', 'Hội thoại', 0, now()),
	('truyen-ngan', 'Truyện ngắn', 1, now()),
	('toeic', 'Luyện nghe kiểu TOEIC', 2, now()),
	('ielts', 'Luyện nghe kiểu IELTS', 3, now());
