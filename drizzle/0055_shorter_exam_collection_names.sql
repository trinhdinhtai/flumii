-- Only Collections still under their first name; one an Operator renamed keeps its own.
UPDATE "dictation_collection" SET "name" = 'Luyện nghe TOEIC' WHERE "slug" = 'toeic' AND "name" = 'Luyện nghe kiểu TOEIC';--> statement-breakpoint
UPDATE "dictation_collection" SET "name" = 'Luyện nghe IELTS' WHERE "slug" = 'ielts' AND "name" = 'Luyện nghe kiểu IELTS';--> statement-breakpoint
UPDATE "dictation_collection" SET "name" = 'Luyện nghe TOEFL' WHERE "slug" = 'toefl' AND "name" = 'Luyện nghe kiểu TOEFL';
