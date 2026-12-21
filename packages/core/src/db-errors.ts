/** Postgres' code for a broken unique constraint. */
const UNIQUE_VIOLATION = "23505";

/**
 * Whether `error`, or an error it wraps, is a broken unique constraint: any
 * one, or the one named `constraint`.
 */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    const pg = e as { code?: unknown; constraint?: unknown; constraint_name?: unknown };
    if (pg.code !== UNIQUE_VIOLATION) continue;
    // PGlite names the constraint `constraint`, postgres.js `constraint_name`.
    return constraint === undefined || (pg.constraint ?? pg.constraint_name) === constraint;
  }
  return false;
}
