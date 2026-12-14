/** The part of a Song Lesson's video a line is heard in, in milliseconds from the start. */
export type SongLineClip = { startMs: number; endMs: number };

/**
 * The clip of each line of a Song Lesson, from the start of each line
 * (in milliseconds, null while not marked) and the length of its video
 * (null while not known). A line plays from its start until the next line
 * starts; the last line plays to the end of the video. A line has no clip
 * (null) when it or the line after it has no start, or when its clip would
 * be empty because the next line starts at the same moment or earlier.
 */
export function songLineClips(
  startsMs: readonly (number | null)[],
  videoLengthMs: number | null,
): (SongLineClip | null)[] {
  return startsMs.map((startMs, i) => {
    const endMs = i === startsMs.length - 1 ? videoLengthMs : startsMs[i + 1];
    if (startMs === null || endMs === null || endMs <= startMs) return null;
    return { startMs, endMs };
  });
}

/** Why the start of a line of a Song Lesson is not right. */
export type SongStartProblem = {
  position: number;
  /** It has no start, or it does not start after the last line before it that has one. */
  kind: "no-start" | "not-after-previous";
};

/**
 * Every line of a Song Lesson whose start is missing or out of order:
 * starts must go up from each line to the next. A line is compared with
 * the nearest line before it that has a start, so one mistapped line is
 * named alone.
 */
export function songStartProblems(startsMs: readonly (number | null)[]): SongStartProblem[] {
  const problems: SongStartProblem[] = [];
  let previous: number | null = null;
  startsMs.forEach((startMs, position) => {
    if (startMs === null) {
      problems.push({ position, kind: "no-start" });
      return;
    }
    if (previous !== null && startMs <= previous) problems.push({ position, kind: "not-after-previous" });
    previous = startMs;
  });
  return problems;
}
