import { randomUUID } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { fuzzystrmatch } from "@electric-sql/pglite/contrib/fuzzystrmatch";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, it } from "vitest";
import { migrationsFolder } from "@flumii/db/migrations";
import * as schema from "@flumii/db/schema";
import { createCore } from ".";

const now = new Date("2026-12-28T08:00:00Z");

/** Migrates `db` up to the migration `tag`, included, and no further. */
async function migrateUpTo(db: Parameters<typeof migrate>[0], tag: string) {
  const folder = mkdtempSync(join(tmpdir(), "flumii-migrations-"));
  try {
    cpSync(migrationsFolder, folder, { recursive: true });
    const path = join(folder, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(path, "utf8")) as { entries: { tag: string }[] };
    const last = journal.entries.findIndex((entry) => entry.tag === tag);
    writeFileSync(path, JSON.stringify({ ...journal, entries: journal.entries.slice(0, last + 1) }));
    await migrate(db, { migrationsFolder: folder });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A database as it was before runs kept their exercises, with a lesson of two exercises and a Learner. */
async function beforeRunExercises() {
  const db = drizzle({ client: new PGlite({ extensions: { fuzzystrmatch } }), schema });
  await migrateUpTo(db, "0058_grammar_filled");
  const [userId, learnerId, lessonId, first, second] = Array.from({ length: 5 }, () => randomUUID());
  await db.execute(sql`insert into "user" (id, name, email) values (${userId}, '', 'learner@example.com')`);
  await db.execute(sql`insert into learner (id, user_id, timezone, created_at) values (${learnerId}, ${userId}, 'Asia/Ho_Chi_Minh', ${now.toISOString()})`);
  await db.execute(sql`
    insert into grammar_lesson (id, slug, title, level, position, state, source, explanation, created_at)
    values (${lessonId}, 'to-be-a1', 'To be', 'A1', 0, 'published', 'operator', 'Giải thích.', ${now.toISOString()})`);
  // Written last first, so that only their positions give their order.
  await db.execute(sql`
    insert into grammar_exercise (id, lesson_id, position, kind, prompt, data, explanation) values
      (${second}, ${lessonId}, 1, 'gap', 'They ___ here.', '{"kind":"gap","answers":["are"]}', 'Số nhiều.'),
      (${first}, ${lessonId}, 0, 'gap', 'She ___ here.', '{"kind":"gap","answers":["is"]}', 'Số ít.')`);
  return { db, learnerId, lessonId, first, second };
}

it("cancels the Grammar Runs under way with every exercise of their lesson, and keeps completed ones and their lá", async () => {
  const { db, learnerId, lessonId, first, second } = await beforeRunExercises();
  const [completedId, underWayId] = [randomUUID(), randomUUID()];
  await db.execute(sql`
    insert into grammar_run (id, learner_id, lesson_id, shuffles, started_at, completed_at, right_count, exercise_count) values
      (${completedId}, ${learnerId}, ${lessonId}, '{}', ${now.toISOString()}, ${now.toISOString()}, 1, 2),
      (${underWayId}, ${learnerId}, ${lessonId}, '{}', ${now.toISOString()}, null, null, null)`);
  await db.execute(sql`
    insert into grammar_answer (run_id, exercise_id, answer, "right", answered_at) values
      (${completedId}, ${first}, '{"kind":"gap","text":"is"}', true, ${now.toISOString()}),
      (${completedId}, ${second}, '{"kind":"gap","text":"is"}', false, ${now.toISOString()}),
      (${underWayId}, ${first}, '{"kind":"gap","text":"is"}', true, ${now.toISOString()})`);
  await db.execute(sql`
    insert into xp_entry (learner_id, amount, kind, earned_at) values (${learnerId}, 5, 'grammar', ${now.toISOString()})`);

  await migrate(db, { migrationsFolder });

  const core = createCore({ db, clock: { now: () => now } });
  expect((await core.grammarPath(learnerId))[0].lessons[0]).toMatchObject({
    status: "completed",
    completed: true,
    best: { right: 1, total: 2 },
  });
  expect((await core.xp(learnerId)).total).toBe(5);
  const run = (await core.startGrammarRun(learnerId, "to-be-a1"))!;
  expect(run.runId).not.toBe(underWayId);
  expect(run.exercises.every(({ answered }) => answered === null)).toBe(true);
});

it("begins a Grammar Run for the app not updated yet, which gives no exercises", async () => {
  const { db, learnerId, lessonId, first, second } = await beforeRunExercises();
  await migrate(db, { migrationsFolder });

  await db.execute(sql`
    insert into grammar_run (learner_id, lesson_id, shuffles, started_at)
    values (${learnerId}, ${lessonId}, '{}', ${now.toISOString()}) on conflict do nothing`);

  const run = (await createCore({ db, clock: { now: () => now } }).startGrammarRun(learnerId, "to-be-a1"))!;
  expect(run.exercises.map(({ id }) => id)).toEqual([first, second]);
});

it("keeps a lesson completed that was before there was a pass mark, or in the app not updated yet, whatever its score", async () => {
  const db = drizzle({ client: new PGlite({ extensions: { fuzzystrmatch } }), schema });
  await migrateUpTo(db, "0061_cancel_ten_exercise_runs");
  const [userId, learnerId, beforeId, meanwhileId] = Array.from({ length: 4 }, () => randomUUID());
  await db.execute(sql`insert into "user" (id, name, email) values (${userId}, '', 'learner@example.com')`);
  await db.execute(sql`insert into learner (id, user_id, timezone, created_at) values (${learnerId}, ${userId}, 'Asia/Ho_Chi_Minh', ${now.toISOString()})`);
  await db.execute(sql`
    insert into grammar_lesson (id, slug, title, level, position, state, source, explanation, created_at) values
      (${beforeId}, 'to-be-a1', 'To be', 'A1', 0, 'published', 'operator', 'Giải thích.', ${now.toISOString()}),
      (${meanwhileId}, 'can-a1', 'Can', 'A1', 1, 'published', 'operator', 'Giải thích.', ${now.toISOString()})`);
  const completeRun = (lessonId: string, right: number) =>
    db.execute(sql`
      insert into grammar_run (learner_id, lesson_id, exercise_ids, shuffles, started_at, completed_at, right_count, exercise_count)
      values (${learnerId}, ${lessonId}, '{}', '{}', ${now.toISOString()}, ${now.toISOString()}, ${right}, 10)`);
  await completeRun(beforeId, 2);

  await migrate(db, { migrationsFolder });
  await completeRun(meanwhileId, 3);

  const core = createCore({ db, clock: { now: () => now } });
  expect((await core.grammarPath(learnerId))[0].lessons).toMatchObject([
    { status: "completed", completed: true, best: { right: 2, total: 10 } },
    { status: "completed", completed: true, best: { right: 3, total: 10 } },
  ]);
});

it("gives the exercises there were a difficulty by their place, and the first Grammar Point of their lesson", async () => {
  const db = drizzle({ client: new PGlite({ extensions: { fuzzystrmatch } }), schema });
  await migrateUpTo(db, "0059_grammar_run_exercises");
  const [taughtId, untaughtId] = [randomUUID(), randomUUID()];
  await db.execute(sql`
    insert into grammar_lesson (id, slug, title, level, position, state, source, explanation, points, created_at) values
      (${taughtId}, 'to-be-a1', 'To be', 'A1', 0, 'published', 'operator', 'Giải thích.', '{to-be,articles}', ${now.toISOString()}),
      (${untaughtId}, 'can-a1', 'Can', 'A1', 1, 'draft', 'operator', '', '{}', ${now.toISOString()})`);
  await db.execute(sql`
    insert into grammar_exercise (lesson_id, position, kind, prompt, data, explanation)
    select lesson, n, 'gap', 'They ___ here. ' || n, '{"kind":"gap","answers":["are"]}', 'Số nhiều.'
    from unnest(array[${taughtId}, ${untaughtId}]::uuid[]) lesson, generate_series(0, 6) n`);

  await migrate(db, { migrationsFolder });

  const operatorId = randomUUID();
  await db.execute(sql`insert into "user" (id, name, email, is_operator) values (${operatorId}, '', 'operator@example.com', true)`);
  const operator = await createCore({ db, clock: { now: () => now } }).asOperator(operatorId);
  const values = async (id: string) =>
    (await operator.getGrammarLesson(id))!.exercises.map(({ difficulty, point }) => [difficulty, point]);
  expect(await values(taughtId)).toEqual([1, 1, 1, 1, 1, 2, 2].map((difficulty) => [difficulty, "to-be"]));
  expect(await values(untaughtId)).toEqual([1, 1, 1, 1, 1, 2, 2].map((difficulty) => [difficulty, null]));
});
