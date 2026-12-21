-- TOEIC Courses now use the score ranges ETS maps to CEFR levels A1 to C1.
-- Each Deck keeps the place it had on the old five-step scale.
UPDATE "deck" SET "level" = CASE "deck"."level"
	WHEN '10-215' THEN '120-224'
	WHEN '220-465' THEN '225-549'
	WHEN '470-725' THEN '550-784'
	WHEN '730-855' THEN '785-944'
	WHEN '860-990' THEN '945-990'
	ELSE "deck"."level"
END
FROM "course"
WHERE "course"."id" = "deck"."course_id" AND "course"."level_scale" = 'toeic';
