ALTER TABLE "dictation_line" ALTER COLUMN "voice" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "dictation_lesson" ADD COLUMN "youtube_video_id" text;--> statement-breakpoint
ALTER TABLE "dictation_lesson" ADD COLUMN "artist" text;--> statement-breakpoint
-- The Collection of Song Lessons (ADR 0009), after every Collection there is.
INSERT INTO "dictation_collection" ("slug", "name", "position", "created_at")
SELECT 'hoc-qua-bai-hat', 'Học qua bài hát', coalesce(max("position") + 1, 0), now()
FROM "dictation_collection"
ON CONFLICT DO NOTHING;
