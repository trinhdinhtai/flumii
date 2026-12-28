-- Runs under way were begun with every exercise of their lesson; a run now draws eight from its bank.
-- Their answers go with them. Completed runs keep their scores, and the XP they earned stays.
DELETE FROM "grammar_run" WHERE "completed_at" IS NULL;
