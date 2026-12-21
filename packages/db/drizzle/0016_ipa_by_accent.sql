-- A Word has IPA for a British and an American accent. Existing Words get
-- their one IPA for both until an Operator corrects them.
ALTER TABLE "word" ADD COLUMN "ipa_uk" text;--> statement-breakpoint
ALTER TABLE "word" ADD COLUMN "ipa_us" text;--> statement-breakpoint
UPDATE "word" SET "ipa_uk" = "ipa", "ipa_us" = "ipa";--> statement-breakpoint
ALTER TABLE "word" ALTER COLUMN "ipa_uk" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "word" ALTER COLUMN "ipa_us" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "word" DROP COLUMN "ipa";
