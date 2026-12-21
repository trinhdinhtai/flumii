CREATE TABLE "word_list" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY (sequence name "word_list_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"learner_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "word_list_word" (
	"list_id" uuid NOT NULL,
	"word_id" uuid NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY (sequence name "word_list_word_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"saved_at" timestamp with time zone NOT NULL,
	CONSTRAINT "word_list_word_list_id_word_id_pk" PRIMARY KEY("list_id","word_id")
);
--> statement-breakpoint
ALTER TABLE "word_list" ADD CONSTRAINT "word_list_learner_id_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_list_word" ADD CONSTRAINT "word_list_word_list_id_word_list_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."word_list"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_list_word" ADD CONSTRAINT "word_list_word_word_id_word_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."word"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "word_list_learner_id_idx" ON "word_list" USING btree ("learner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "word_list_saved_unique" ON "word_list" USING btree ("learner_id") WHERE "word_list"."kind" = 'saved';--> statement-breakpoint
CREATE INDEX "word_list_word_word_id_idx" ON "word_list_word" USING btree ("word_id");