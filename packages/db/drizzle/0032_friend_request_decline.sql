CREATE TABLE "friend_request_decline" (
	"sender_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"declined_at" timestamp with time zone NOT NULL,
	CONSTRAINT "friend_request_decline_sender_id_recipient_id_pk" PRIMARY KEY("sender_id","recipient_id")
);
--> statement-breakpoint
ALTER TABLE "friend_request_decline" ADD CONSTRAINT "friend_request_decline_sender_id_learner_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_request_decline" ADD CONSTRAINT "friend_request_decline_recipient_id_learner_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."learner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "friend_request_decline_recipient_id_idx" ON "friend_request_decline" USING btree ("recipient_id");