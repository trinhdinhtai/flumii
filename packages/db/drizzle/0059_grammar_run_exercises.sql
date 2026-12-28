ALTER TABLE "grammar_run" ADD COLUMN "exercise_ids" uuid[];--> statement-breakpoint
-- A run under way has every exercise of its lesson: until now, adding or removing one cancelled it.
UPDATE "grammar_run" SET "exercise_ids" = ARRAY(SELECT "grammar_exercise"."id" FROM "grammar_exercise" WHERE "grammar_exercise"."lesson_id" = "grammar_run"."lesson_id" ORDER BY "grammar_exercise"."position") WHERE "completed_at" IS NULL;--> statement-breakpoint
-- A completed run had those it has answers to; the ones removed since are not known any more.
UPDATE "grammar_run" SET "exercise_ids" = ARRAY(SELECT "grammar_exercise"."id" FROM "grammar_answer" INNER JOIN "grammar_exercise" ON "grammar_exercise"."id" = "grammar_answer"."exercise_id" WHERE "grammar_answer"."run_id" = "grammar_run"."id" ORDER BY "grammar_exercise"."position") WHERE "completed_at" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "grammar_run" ALTER COLUMN "exercise_ids" SET NOT NULL;--> statement-breakpoint
-- The app of the last release serves until the next one is built, and begins runs without the column:
-- they get every exercise of the lesson. A later migration can drop this trigger and its function.
CREATE FUNCTION "grammar_run_fill_exercise_ids"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	NEW."exercise_ids" := ARRAY(SELECT "id" FROM "grammar_exercise" WHERE "lesson_id" = NEW."lesson_id" ORDER BY "position");
	RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER "grammar_run_fill_exercise_ids" BEFORE INSERT ON "grammar_run" FOR EACH ROW WHEN (NEW."exercise_ids" IS NULL) EXECUTE FUNCTION "grammar_run_fill_exercise_ids"();
