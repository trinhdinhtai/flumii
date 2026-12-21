CREATE TABLE "friend_request" (
	"sender_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "friend_request_sender_id_recipient_id_pk" PRIMARY KEY("sender_id","recipient_id"),
	CONSTRAINT "friend_request_not_self" CHECK ("friend_request"."sender_id" <> "friend_request"."recipient_id")
);
--> statement-breakpoint
CREATE TABLE "friendship" (
	"learner_a_id" uuid NOT NULL,
	"learner_b_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "friendship_learner_a_id_learner_b_id_pk" PRIMARY KEY("learner_a_id","learner_b_id"),
	CONSTRAINT "friendship_ordered_pair" CHECK ("friendship"."learner_a_id" < "friendship"."learner_b_id")
);
--> statement-breakpoint
ALTER TABLE "friend_request" ADD CONSTRAINT "friend_request_sender_id_learner_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_request" ADD CONSTRAINT "friend_request_recipient_id_learner_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_learner_a_id_learner_id_fk" FOREIGN KEY ("learner_a_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_learner_b_id_learner_id_fk" FOREIGN KEY ("learner_b_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "friend_request_pair_unique" ON "friend_request" USING btree (least("sender_id", "recipient_id"),greatest("sender_id", "recipient_id"));--> statement-breakpoint
CREATE INDEX "friend_request_recipient_id_idx" ON "friend_request" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "friendship_learner_b_id_idx" ON "friendship" USING btree ("learner_b_id");