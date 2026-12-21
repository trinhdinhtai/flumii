CREATE TABLE "topic" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "topic_name_unique" ON "topic" USING btree (lower("name"));
--> statement-breakpoint
INSERT INTO "topic" ("name", "created_at") VALUES
	('Email & Giao tiếp', now()),
	('Họp hành', now()),
	('Văn phòng', now()),
	('IT & Phần mềm', now()),
	('Bán hàng & Khách hàng', now());
